import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Presentation } from 'lucide-react';
import { listDemos, getDemo, DemoApiError, type Demo, type DemoSummary } from '../utils/demoApi';
import { buildChecklist, emptyTerms, progress, type LeadTerms } from '../utils/leadTerms';

interface Props {
  leadId: string;
  /** Saved checklist for this lead (from the lead's notes), if any. */
  terms: LeadTerms | null;
  /** Persists the checklist. Throws on failure. */
  onSaveTerms: (terms: LeadTerms) => Promise<void>;
}

/**
 * Top of the lead page: opens the client demo attached to this lead (one per lead) and
 * holds the negotiation checklist built from that demo's cover page.
 */
export default function LeadDemoPanel({ leadId, terms, onSaveTerms }: Props) {
  const [summary, setSummary] = useState<DemoSummary | null | undefined>(undefined);
  const [demo, setDemo] = useState<Demo | null>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<LeadTerms | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    let alive = true;
    setSummary(undefined);
    setDemo(null);
    setError('');
    listDemos()
      .then(async (all) => {
        const found = all.find((d) => d.leadId === leadId) ?? null;
        if (!alive) return;
        setSummary(found);
        if (found) {
          const d = await getDemo(found.demoId);
          if (alive) setDemo(d);
        }
      })
      .catch((e) => {
        if (alive) setError(e instanceof DemoApiError ? e.message : 'Could not load the client demo.');
      });
    return () => { alive = false; };
  }, [leadId]);

  const checklist = useMemo(() => (demo ? buildChecklist(demo) : null), [demo]);

  useEffect(() => {
    if (summary) setDraft(terms && terms.demoId === summary.demoId ? terms : emptyTerms(summary.demoId));
  }, [summary, terms]);

  const sections = useMemo(() => {
    const out: { name: string; items: NonNullable<typeof checklist>['items'] }[] = [];
    for (const it of checklist?.items ?? []) {
      let s = out.find((x) => x.name === it.section);
      if (!s) { s = { name: it.section, items: [] }; out.push(s); }
      s.items.push(it);
    }
    return out;
  }, [checklist]);

  const patch = (p: Partial<LeadTerms>) => { setDraft((d) => (d ? { ...d, ...p } : d)); setSaveState('idle'); };
  const patchItem = (key: string, p: Partial<{ done: boolean; note: string }>) => {
    setDraft((d) => d && ({ ...d, items: { ...d.items, [key]: { ...(d.items[key] ?? { done: false, note: '' }), ...p } } }));
    setSaveState('idle');
  };

  const save = async () => {
    if (!draft) return;
    setSaveState('saving');
    try {
      const next = { ...draft, updatedAt: new Date().toISOString() };
      await onSaveTerms(next);
      setDraft(next);
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  const pr = checklist && draft ? progress(checklist, draft) : null;

  return (
    <div className="card mb-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Presentation size={18} className="text-ace-cyan" /> Client demo
        </h2>
        {summary && (
          <Link to={`/demos/${summary.demoId}?lead=${encodeURIComponent(leadId)}`} className="btn-primary text-sm">
            Preview demo
          </Link>
        )}
      </div>
      {error && <p className="text-red-400 text-sm mt-2" role="alert">{error}</p>}
      {!error && summary === undefined && <p className="text-ace-muted text-sm mt-2">Loading...</p>}
      {!error && summary === null && (
        <p className="text-ace-muted text-xs mt-2">
          No demo is attached to this lead. To attach one, run <code>infra/demo-attach.sh &lt;demoId&gt; {leadId}</code>.
        </p>
      )}
      {summary && <p className="text-sm mt-1">{summary.title}</p>}

      {summary && checklist && draft && (
        <details className="mt-4" open>
          <summary className="cursor-pointer font-semibold text-sm">
            Negotiation checklist{pr ? ` (${pr.done} of ${pr.total} covered)` : ''}
          </summary>
          <p className="text-ace-muted text-xs mt-1 mb-3">
            Every point from the demo cover page. Tick each one as you cover it and note what the client said or agreed to.
          </p>

          <div className="grid gap-3 sm:grid-cols-3 mb-4">
            <label className="text-xs text-ace-muted">Package discussed
              <select className="input mt-1" value={draft.tier} onChange={(e) => patch({ tier: e.target.value })}>
                <option value="">Not decided</option>
                {checklist.tiers.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
            <label className="text-xs text-ace-muted">Agreed price
              <input className="input mt-1" value={draft.agreedPrice} onChange={(e) => patch({ agreedPrice: e.target.value })} placeholder="e.g. $4,500" />
            </label>
            <label className="text-xs text-ace-muted">Timeline option
              <select className="input mt-1" value={draft.duration} onChange={(e) => patch({ duration: e.target.value })}>
                <option value="">Not decided</option>
                {checklist.durations.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </label>
          </div>

          {sections.map((s) => (
            <div key={s.name} className="mb-4">
              <h3 className="text-xs uppercase tracking-wide text-ace-muted mb-1">{s.name}</h3>
              <ul className="space-y-2">
                {s.items.map((it) => {
                  const v = draft.items[it.key];
                  return (
                    <li key={it.key} className="rounded-lg border border-[rgba(255,255,255,0.06)] p-3">
                      <label className="flex items-start gap-2 text-sm cursor-pointer">
                        <input type="checkbox" className="mt-1" checked={!!v?.done} onChange={(e) => patchItem(it.key, { done: e.target.checked })} />
                        <span>
                          <span className="font-medium">{it.label}</span>
                          {it.detail && <span className="block text-ace-muted text-xs mt-0.5">{it.detail}</span>}
                        </span>
                      </label>
                      <input className="input mt-2 text-sm" aria-label={`Notes on ${it.label}`} placeholder="What the client said or agreed"
                        value={v?.note || ''} onChange={(e) => patchItem(it.key, { note: e.target.value })} />
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <label className="text-xs text-ace-muted block mb-3">Anything else from the conversation
            <textarea className="input mt-1 min-h-[80px] resize-y" value={draft.general} onChange={(e) => patch({ general: e.target.value })} />
          </label>
          <div className="flex items-center gap-3">
            <button onClick={save} disabled={saveState === 'saving'} className="btn-primary text-sm">
              {saveState === 'saving' ? 'Saving...' : 'Save checklist'}
            </button>
            {saveState === 'saved' && <span className="text-green-400 text-xs">Saved</span>}
            {saveState === 'error' && <span className="text-red-400 text-xs" role="alert">Could not save. Try again.</span>}
          </div>
        </details>
      )}
    </div>
  );
}

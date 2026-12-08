import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Presentation } from 'lucide-react';
import { listDemos, DemoApiError, type DemoSummary } from '../utils/demoApi';

/** Lead page panel: opens the client demo attached to this lead (one demo per lead). */
export default function LeadDemoPanel({ leadId }: { leadId: string }) {
  const [demo, setDemo] = useState<DemoSummary | null | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setDemo(undefined);
    setError('');
    listDemos()
      .then((all) => { if (alive) setDemo(all.find((d) => d.leadId === leadId) ?? null); })
      .catch((e) => {
        if (alive) setError(e instanceof DemoApiError ? e.message : 'Could not load the client demo.');
      });
    return () => { alive = false; };
  }, [leadId]);

  return (
    <div className="card">
      <h3 className="font-semibold mb-3 flex items-center gap-2">
        <Presentation size={16} className="text-ace-cyan" /> Client demo
      </h3>
      {error && <p className="text-red-400 text-sm" role="alert">{error}</p>}
      {!error && demo === undefined && <p className="text-ace-muted text-sm">Loading...</p>}
      {!error && demo === null && (
        <p className="text-ace-muted text-xs">
          No demo is attached to this lead. To attach one, run <code>infra/demo-attach.sh &lt;demoId&gt; {leadId}</code>.
        </p>
      )}
      {!error && demo && (
        <>
          <p className="text-sm mb-3">{demo.title}</p>
          <Link to={`/demos/${demo.demoId}?lead=${encodeURIComponent(leadId)}`} className="btn-primary w-full text-sm block text-center">
            Preview demo
          </Link>
        </>
      )}
    </div>
  );
}

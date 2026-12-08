/**
 * Negotiation checklist for a lead, built from the attached client demo's cover page.
 *
 * Stored inside Quote.internalNotes after a marker line, so no backend schema change is needed.
 * The notes textarea only ever sees the plain text before the marker.
 */
import type { Demo } from './demoApi';

export const TERMS_MARKER = '\n\n<!--ACE-DEMO-TERMS-->\n';

export interface TermsItem { done: boolean; note: string }
export interface LeadTerms {
  demoId: string;
  tier: string;
  agreedPrice: string;
  duration: string;
  general: string;
  items: Record<string, TermsItem>;
  updatedAt: string;
}

export function emptyTerms(demoId: string): LeadTerms {
  return { demoId, tier: '', agreedPrice: '', duration: '', general: '', items: {}, updatedAt: '' };
}

/** Split stored internalNotes into the plain notes text and the saved checklist (if any). */
export function splitNotes(raw: string | null | undefined): { text: string; terms: LeadTerms | null } {
  const s = raw || '';
  const at = s.indexOf(TERMS_MARKER);
  if (at < 0) return { text: s, terms: null };
  const text = s.slice(0, at);
  try {
    const t = JSON.parse(s.slice(at + TERMS_MARKER.length));
    if (t && typeof t === 'object' && typeof t.demoId === 'string' && t.items && typeof t.items === 'object') {
      return { text, terms: { ...emptyTerms(t.demoId), ...t } };
    }
  } catch { /* fall through: keep the text, drop an unreadable block */ }
  return { text, terms: null };
}

export function joinNotes(text: string, terms: LeadTerms | null): string {
  return terms ? `${text}${TERMS_MARKER}${JSON.stringify(terms)}` : text;
}

export interface ChecklistItem { key: string; section: string; label: string; detail?: string }
export interface Checklist {
  tiers: { value: string; label: string }[];
  durations: { value: string; label: string }[];
  items: ChecklistItem[];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/** Every point on the demo's cover page, as a list to confirm with the client. */
export function buildChecklist(demo: Demo): Checklist {
  const items: ChecklistItem[] = [];
  const tiers: Checklist['tiers'] = [];
  const durations: Checklist['durations'] = [];
  const add = (section: string, label: string, detail?: string) => {
    if (!label) return;
    items.push({ key: `${slug(section)}:${slug(label)}:${items.length}`, section, label, detail });
  };
  const inv = demo.cover?.investment;
  if (inv) {
    for (const g of inv.groups) {
      for (const t of g.tiers) tiers.push({ value: `${g.name} / ${t.name}`, label: `${g.name}: ${t.name} (${t.price}${t.priceNote ? ' ' + t.priceNote : ''})` });
    }
    add('Free demo', inv.freeDemo.label, `${inv.freeDemo.price}. ${inv.freeDemo.text}`);
    add('Ongoing', inv.ongoing.title || 'Ongoing support', inv.ongoing.text);
    for (const p of inv.ongoing.points || []) add('Ongoing', p);
    if (inv.ownership) for (const p of inv.ownership.items) add('Ownership', p.title, p.text);
    if (inv.costs) for (const r of inv.costs.rows) add('Costs outside the build', r.item, `${r.estimate}${r.note ? '. ' + r.note : ''}`);
    if (inv.timeline) {
      for (const d of inv.timeline.durations) durations.push({ value: d.name, label: `${d.name}: ${d.duration}` });
      add('Timeline', 'Start date and what we need from the client', inv.timeline.startNote);
      for (const s of inv.timeline.path) add('Timeline', s.what, `${s.when}. Due: ${s.due}`);
    }
    for (const p of inv.why.points) add('Why ACE', p.title, p.text);
    add('Next step', inv.nextStep.title || 'Next step', inv.nextStep.text);
    for (const t of inv.terms) add('Terms', t);
  } else {
    for (const p of demo.phases || []) {
      tiers.push({ value: p.name, label: `${p.name} (${p.price})` });
      add('Phases', p.name, `${p.includes}. ${p.price}`);
    }
    for (const o of demo.paymentOptions || []) add('Payment', o.phase, o.options.join(' / ') + (o.note ? `. ${o.note}` : ''));
    if (demo.ongoing) add('Ongoing', 'Ongoing support', demo.ongoing);
  }
  return { tiers, durations, items };
}

export function progress(checklist: Checklist, terms: LeadTerms): { done: number; total: number } {
  const total = checklist.items.length;
  const done = checklist.items.filter((i) => terms.items[i.key]?.done).length;
  return { done, total };
}

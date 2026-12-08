import { describe, it, expect } from 'vitest';
import { splitNotes, joinNotes, emptyTerms, buildChecklist, progress } from './leadTerms';
import type { Demo } from './demoApi';

describe('leadTerms storage', () => {
  it('returns plain notes untouched when there is no checklist', () => {
    expect(splitNotes('hello')).toEqual({ text: 'hello', terms: null });
    expect(splitNotes(null)).toEqual({ text: '', terms: null });
  });
  it('round-trips notes and checklist', () => {
    const t = { ...emptyTerms('demo_abc123'), tier: 'A / B', items: { k: { done: true, note: 'ok' } } };
    const back = splitNotes(joinNotes('my notes', t));
    expect(back.text).toBe('my notes');
    expect(back.terms).toEqual(t);
  });
  it('keeps the text and drops an unreadable block', () => {
    expect(splitNotes('x\n\n<!--ACE-DEMO-TERMS-->\n{bad')).toEqual({ text: 'x', terms: null });
  });
  it('joins without a marker when there is no checklist', () => {
    expect(joinNotes('only', null)).toBe('only');
  });
});

describe('buildChecklist', () => {
  const demo = {
    title: 't', preparedFor: 'p', date: 'd', summary: 's',
    phases: [{ name: 'Phase 1', includes: 'stuff', price: '$100' }],
    paymentOptions: [{ phase: 'Phase 1', options: ['Upfront', 'Split'] }],
    ongoing: 'Hosting',
  } as unknown as Demo;
  it('falls back to phases when there is no cover', () => {
    const c = buildChecklist(demo);
    expect(c.tiers).toEqual([{ value: 'Phase 1', label: 'Phase 1 ($100)' }]);
    expect(c.items.map((i) => i.section)).toEqual(['Phase' + 's', 'Payment', 'Ongoing']);
    expect(new Set(c.items.map((i) => i.key)).size).toBe(c.items.length);
  });
  it('counts progress', () => {
    const c = buildChecklist(demo);
    const t = { ...emptyTerms('x'), items: { [c.items[0].key]: { done: true, note: '' } } };
    expect(progress(c, t)).toEqual({ done: 1, total: 3 });
  });
});

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { saveSelection, restoreSelection, type SelectableInput } from './selection';

function fakeInput(value: string, start: number, end: number): SelectableInput & { focused: boolean } {
  const el = {
    value,
    selectionStart: start as number | null,
    selectionEnd: end as number | null,
    focused: false,
    focus() { el.focused = true; },
    setSelectionRange(s: number, e: number) { el.selectionStart = s; el.selectionEnd = e; },
  };
  return el;
}

describe('password toggle selection', () => {
  it('restores caret and focus after the input is reset', () => {
    const el = fakeInput('secret', 2, 4);
    const saved = saveSelection(el, true);
    el.selectionStart = 6; el.selectionEnd = 6; // browser resets on type change
    restoreSelection(el, saved);
    expect([el.selectionStart, el.selectionEnd, el.focused]).toEqual([2, 4, true]);
  });

  it('does not steal focus when the input was not focused', () => {
    const el = fakeInput('secret', 1, 1);
    restoreSelection(el, saveSelection(el, false));
    expect(el.focused).toBe(false);
  });

  it('keeps the caret unchanged for any value and caret', () => {
    fc.assert(
      fc.property(fc.string(), fc.nat(), fc.nat(), (value, a, b) => {
        const s = Math.min(a, value.length);
        const e = Math.min(Math.max(a, b), value.length);
        const el = fakeInput(value, Math.min(s, e), e);
        const saved = saveSelection(el, true);
        el.selectionStart = value.length; el.selectionEnd = value.length;
        restoreSelection(el, saved);
        return el.selectionStart === Math.min(s, e) && el.selectionEnd === e;
      }),
      { numRuns: 100 },
    );
  });
});

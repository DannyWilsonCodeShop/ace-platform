import { describe, it, expect } from 'vitest';
import { initialState, reduce, type State } from './demoMachine';

const opts = { reducedMotion: false, themeIds: ['a', 'b'] };
const reduced = { ...opts, reducedMotion: true };

describe('demoMachine', () => {
  it('starts in before', () => {
    expect(initialState()).toEqual({ phase: 'before', themeId: null, slider: 50 });
  });
  it('select moves to transforming', () => {
    expect(reduce(initialState(), { type: 'select', themeId: 'a' }, opts)).toEqual({ phase: 'transforming', themeId: 'a', slider: 50 });
  });
  it('select with reduced motion reveals immediately', () => {
    expect(reduce(initialState(), { type: 'select', themeId: 'a' }, reduced).phase).toBe('revealed');
  });
  it('ignores unknown themes and selection/reset while transforming', () => {
    const s = initialState();
    expect(reduce(s, { type: 'select', themeId: 'x' }, opts)).toBe(s);
    const t: State = { phase: 'transforming', themeId: 'a', slider: 50 };
    expect(reduce(t, { type: 'select', themeId: 'b' }, opts)).toBe(t);
    expect(reduce(t, { type: 'reset' }, opts)).toBe(t);
  });
  it('done reveals only from transforming', () => {
    const t: State = { phase: 'transforming', themeId: 'a', slider: 50 };
    expect(reduce(t, { type: 'done' }, opts).phase).toBe('revealed');
    const s = initialState();
    expect(reduce(s, { type: 'done' }, opts)).toBe(s);
  });
  it('slide works only when revealed and clamps', () => {
    const r: State = { phase: 'revealed', themeId: 'a', slider: 50 };
    expect(reduce(r, { type: 'slide', value: 150 }, opts).slider).toBe(100);
    const s = initialState();
    expect(reduce(s, { type: 'slide', value: 10 }, opts)).toBe(s);
  });
  it('reselect from revealed resets slider; reset returns to before', () => {
    const r: State = { phase: 'revealed', themeId: 'a', slider: 20 };
    expect(reduce(r, { type: 'select', themeId: 'b' }, opts)).toEqual({ phase: 'transforming', themeId: 'b', slider: 50 });
    expect(reduce(r, { type: 'reset' }, opts)).toEqual(initialState());
  });
});

import { describe, expect, it } from 'vitest';
import { clipPathFor, clipPercent } from './slider';

describe('clipPercent', () => {
  it('returns 50 for NaN and non-numbers', () => {
    expect(clipPercent(NaN)).toBe(50);
    expect(clipPercent(undefined as unknown as number)).toBe(50);
    expect(clipPercent('7' as unknown as number)).toBe(50);
  });
  it('clamps out-of-range values and infinities', () => {
    expect(clipPercent(-5)).toBe(0);
    expect(clipPercent(150)).toBe(100);
    expect(clipPercent(Infinity)).toBe(100);
    expect(clipPercent(-Infinity)).toBe(0);
  });
  it('is the identity inside [0, 100]', () => {
    for (const v of [0, 0.5, 33.3, 50, 99.9, 100]) expect(clipPercent(v)).toBe(v);
  });
  it('is non-decreasing', () => {
    const xs = [-Infinity, -10, 0, 20, 50, 100, 120, Infinity];
    for (let i = 1; i < xs.length; i++) {
      expect(clipPercent(xs[i])).toBeGreaterThanOrEqual(clipPercent(xs[i - 1]));
    }
  });
});

describe('clipPathFor', () => {
  it('builds an inset clip-path', () => {
    expect(clipPathFor(30)).toBe('inset(0 70% 0 0)');
    expect(clipPathFor(0)).toBe('inset(0 100% 0 0)');
    expect(clipPathFor(100)).toBe('inset(0 0% 0 0)');
  });
  it('clamps and handles NaN', () => {
    expect(clipPathFor(250)).toBe('inset(0 0% 0 0)');
    expect(clipPathFor(-1)).toBe('inset(0 100% 0 0)');
    expect(clipPathFor(NaN)).toBe('inset(0 50% 0 0)');
  });
});

import { describe, it, expect } from 'vitest';
import { isValidOwnerSub, lifecycleOwnerSub } from './lifecycleOwner';

/**
 * Unit tests for the TD-1 (TECH_DEBT #20) owner-stamp helper. Pure, AWS-free.
 * The data-layer "customer A cannot read customer B's row" behavior is enforced
 * by AppSync's ownerDefinedIn comparison and is only observable at
 * deploy/integration time (design §6/§8); these tests cover the stamp-correctness
 * half — a bad value can never be written.
 */
describe('lifecycleOwnerSub (TD-1 owner-stamp helper)', () => {
  it('returns a valid key (already canonical)', () => {
    expect(lifecycleOwnerSub('user@example.com')).toBe('user@example.com');
  });

  it('lowercases + trims (Invariant OWN-1: already-exists / mixed-case email path)', () => {
    expect(lifecycleOwnerSub('  User@Example.COM  ')).toBe('user@example.com');
  });

  it('throws TypeError on an empty string', () => {
    expect(() => lifecycleOwnerSub('')).toThrow(TypeError);
  });

  it('throws TypeError on a whitespace-only string', () => {
    expect(() => lifecycleOwnerSub('   ')).toThrow(TypeError);
  });

  it('throws TypeError on null', () => {
    expect(() => lifecycleOwnerSub(null)).toThrow(TypeError);
  });

  it('throws TypeError on undefined', () => {
    expect(() => lifecycleOwnerSub(undefined)).toThrow(TypeError);
  });

  it('distinct owners canonicalize to distinct keys (no collision)', () => {
    expect(lifecycleOwnerSub('a@x.com')).not.toBe(lifecycleOwnerSub('b@x.com'));
  });
});

describe('isValidOwnerSub (TD-1 owner-key guard)', () => {
  it('is true for a plain non-empty string', () => {
    expect(isValidOwnerSub('user@example.com')).toBe(true);
  });

  it('is false for empty / whitespace-only / null / undefined', () => {
    expect(isValidOwnerSub('')).toBe(false);
    expect(isValidOwnerSub('   ')).toBe(false);
    expect(isValidOwnerSub(null)).toBe(false);
    expect(isValidOwnerSub(undefined)).toBe(false);
  });

  it('is false for a client-payload-shaped object/array (server-trusted scalar only)', () => {
    expect(isValidOwnerSub({ sub: 'x' })).toBe(false);
    expect(isValidOwnerSub(['x'])).toBe(false);
  });
});

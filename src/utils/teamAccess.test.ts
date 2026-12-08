import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { normalizeGroups, isTeamMember } from './teamAccess';

describe('teamAccess', () => {
  it('normalizes arrays and strings', () => {
    expect(normalizeGroups(['owner', 'crew'])).toEqual(['owner', 'crew']);
    expect(normalizeGroups('[owner manager]')).toEqual(['owner', 'manager']);
    expect(normalizeGroups('[owner, manager]')).toEqual(['owner', 'manager']);
    expect(normalizeGroups('owner,customer')).toEqual(['owner', 'customer']);
    expect(normalizeGroups('')).toEqual([]);
    expect(normalizeGroups(null)).toEqual([]);
    expect(normalizeGroups(undefined)).toEqual([]);
  });

  it('identifies team members', () => {
    expect(isTeamMember('[manager]')).toBe(true);
    expect(isTeamMember(['customer', 'owner'])).toBe(true);
    expect(isTeamMember(['customer'])).toBe(false);
    expect(isTeamMember('[ownerx]')).toBe(false);
    expect(isTeamMember(undefined)).toBe(false);
  });

  it('Feature: client-demo-widget, Property 1: Team role rule', () => {
    // **Validates: Requirements 2.1, 2.2**
    const name = fc.constantFrom('owner', 'manager', 'crew', 'customer', 'ownerx', 'x');
    fc.assert(
      fc.property(fc.array(name, { maxLength: 5 }), fc.constantFrom('array', 'bracket', 'space', 'comma'), (names, form) => {
        const claim =
          form === 'array' ? names
          : form === 'bracket' ? `[${names.join(' ')}]`
          : form === 'space' ? names.join(' ')
          : names.join(',');
        const expected = names.some((n) => n === 'owner' || n === 'manager');
        expect(isTeamMember(claim)).toBe(expected);
      }),
      { numRuns: 100 },
    );
  });
});

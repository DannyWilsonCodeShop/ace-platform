import { describe, it, expect } from 'vitest';
import {
  safeNext,
  normalizeGroups,
  destinationForGroups,
  destinationUrl,
  nextFocusIndex,
  toggleState,
} from './rules';

describe('safeNext', () => {
  it('accepts portal URLs', () => {
    expect(safeNext('https://admin.atlantacreativeexchange.com/projects?x=1')).toBe(
      'https://admin.atlantacreativeexchange.com/projects?x=1',
    );
    expect(safeNext('https://PORTAL.atlantacreativeexchange.com/demo')).toBe(
      'https://portal.atlantacreativeexchange.com/demo',
    );
  });

  it('rejects unsafe values', () => {
    const bad: unknown[] = [
      undefined,
      null,
      42,
      '',
      '/projects',
      '//admin.atlantacreativeexchange.com/',
      'javascript:alert(1)',
      'http://admin.atlantacreativeexchange.com/',
      'https://admin.atlantacreativeexchange.com.evil.com/',
      'https://evilatlantacreativeexchange.com/',
      'https://atlantacreativeexchange.com/',
      'https://evil.com/admin.atlantacreativeexchange.com',
      'https://user:pw@admin.atlantacreativeexchange.com/',
      'https://admin.atlantacreativeexchange.com@evil.com/',
      'https://admin.atlantacreativeexchange.com:8443/',
      'https://admin.atlantacreativeexchange.com\\@evil.com/',
      'https:\\\\admin.atlantacreativeexchange.com/',
      ' https://admin.atlantacreativeexchange.com/',
    ];
    for (const b of bad) expect(safeNext(b), String(b)).toBeNull();
  });
});

describe('groups', () => {
  it('normalizes each shape', () => {
    expect(normalizeGroups(['owner', 'crew'])).toEqual(['owner', 'crew']);
    expect(normalizeGroups('[owner, crew]')).toEqual(['owner', 'crew']);
    expect(normalizeGroups('owner,crew')).toEqual(['owner', 'crew']);
    expect(normalizeGroups('owner crew')).toEqual(['owner', 'crew']);
    expect(normalizeGroups('')).toEqual([]);
    expect(normalizeGroups(undefined)).toEqual([]);
  });

  it('picks destination', () => {
    for (const g of ['owner', 'manager', 'crew', 'performer', 'developer']) {
      expect(destinationForGroups([g])).toBe('admin');
      expect(destinationForGroups(`[customer ${g}]`)).toBe('admin');
    }
    expect(destinationForGroups(['customer'])).toBe('portal');
    expect(destinationForGroups([])).toBe('portal');
    expect(destinationForGroups(undefined)).toBe('portal');
    expect(destinationForGroups('owners')).toBe('portal');
  });

  it('maps destination to URL', () => {
    expect(destinationUrl('admin')).toBe('https://admin.atlantacreativeexchange.com/');
    expect(destinationUrl('portal')).toBe('https://portal.atlantacreativeexchange.com/');
  });
});

describe('nextFocusIndex', () => {
  it('cycles and recovers', () => {
    expect(nextFocusIndex(0, 3, false)).toBe(1);
    expect(nextFocusIndex(2, 3, false)).toBe(0);
    expect(nextFocusIndex(0, 3, true)).toBe(2);
    expect(nextFocusIndex(1, 3, true)).toBe(0);
    expect(nextFocusIndex(-1, 3, false)).toBe(0);
    expect(nextFocusIndex(9, 3, true)).toBe(2);
    expect(nextFocusIndex(0, 1, false)).toBe(0);
  });
});

describe('toggleState', () => {
  it('maps visibility', () => {
    expect(toggleState(false)).toEqual({ type: 'password', label: 'Show password', icon: 'eye' });
    expect(toggleState(true)).toEqual({ type: 'text', label: 'Hide password', icon: 'eye-off' });
  });
});

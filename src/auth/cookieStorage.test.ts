import { describe, it, expect } from 'vitest';
import { shouldUseSharedCookies } from './cookieStorage';

describe('shouldUseSharedCookies', () => {
  it('accepts the apex and subdomains', () => {
    expect(shouldUseSharedCookies('atlantacreativeexchange.com')).toBe(true);
    expect(shouldUseSharedCookies('portal.atlantacreativeexchange.com')).toBe(true);
    expect(shouldUseSharedCookies('admin.atlantacreativeexchange.com')).toBe(true);
  });
  it('rejects localhost and lookalikes', () => {
    expect(shouldUseSharedCookies('localhost')).toBe(false);
    expect(shouldUseSharedCookies('')).toBe(false);
    expect(shouldUseSharedCookies('evilatlantacreativeexchange.com')).toBe(false);
    expect(shouldUseSharedCookies('atlantacreativeexchange.com.evil.com')).toBe(false);
  });
});

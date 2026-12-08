import { describe, it, expect, beforeAll } from 'vitest';
import { CookieStorage } from 'aws-amplify/utils';
import { cognitoUserPoolsTokenProvider } from 'aws-amplify/auth/cognito';
import { shouldUseSharedCookies, initAmplify } from './cookieStorage';

describe('initAmplify token storage', () => {
  const jar: string[] = [];
  beforeAll(() => {
    (globalThis as any).document = {
      get cookie() { return jar.join('; '); },
      set cookie(v: string) { jar.push(v); },
    };
  });
  const cfg = { Auth: { Cognito: { userPoolId: 'us-east-1_abc', userPoolClientId: 'client' } } };
  const store = () => (cognitoUserPoolsTokenProvider as any).authTokenStore.getKeyValueStorage();

  it('uses CookieStorage on ACE hosts after configure', async () => {
    initAmplify(cfg, 'admin.atlantacreativeexchange.com');
    expect(store()).toBeInstanceOf(CookieStorage);
    await store().setItem('k', 'v');
    expect(jar.join('\n')).toMatch(/k=v.*domain=\.atlantacreativeexchange\.com/i);
  });

  it('keeps default (non-cookie) storage on localhost', () => {
    initAmplify(cfg, 'localhost');
    expect(store()).not.toBeInstanceOf(CookieStorage);
  });
});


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

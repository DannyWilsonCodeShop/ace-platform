import { describe, it, expect } from 'vitest';
import { signinRedirectUrl, shouldRedirectToWebsite, WEBSITE_HOME, REDIRECT_TO_SITE_SIGNIN } from './redirect';

describe('REDIRECT_TO_SITE_SIGNIN', () => {
  it('is enabled', () => {
    expect(REDIRECT_TO_SITE_SIGNIN).toBe(true);
  });
});

describe('signinRedirectUrl', () => {
  it('encodes the current address', () => {
    const href = 'https://portal.atlantacreativeexchange.com/demo?a=1&b=2#x';
    const url = signinRedirectUrl(href);
    expect(url).toBe(`${WEBSITE_HOME}?signin=1&next=${encodeURIComponent(href)}`);
    expect(new URL(url).searchParams.get('next')).toBe(href);
  });
});

describe('shouldRedirectToWebsite', () => {
  const host = 'admin.atlantacreativeexchange.com';
  it('redirects on ACE hosts when cookies work', () => {
    expect(shouldRedirectToWebsite({ hostname: host, cookiesOk: true, search: '' })).toBe(true);
  });
  it('does not redirect on localhost or other hosts', () => {
    expect(shouldRedirectToWebsite({ hostname: 'localhost', cookiesOk: true, search: '' })).toBe(false);
    expect(shouldRedirectToWebsite({ hostname: 'evil.com', cookiesOk: true, search: '' })).toBe(false);
  });
  it('does not redirect when cookies are blocked', () => {
    expect(shouldRedirectToWebsite({ hostname: host, cookiesOk: false, search: '' })).toBe(false);
  });
  it('honors ?local=1', () => {
    expect(shouldRedirectToWebsite({ hostname: host, cookiesOk: true, search: '?x=1&local=1' })).toBe(false);
  });
});

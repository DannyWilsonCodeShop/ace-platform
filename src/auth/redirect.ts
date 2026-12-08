import { shouldUseSharedCookies } from './cookieStorage';

export const WEBSITE_HOME = 'https://atlantacreativeexchange.com/';

/** Website URL that opens the sign-in modal and returns the user to currentHref afterwards. */
export function signinRedirectUrl(currentHref: string): string {
  return `${WEBSITE_HOME}?signin=1&next=${encodeURIComponent(currentHref)}`;
}

/** Master switch: signed-out portal visits go to the website sign-in modal. */
export const REDIRECT_TO_SITE_SIGNIN = true;

/** Decide whether a signed-out visitor should be sent to the website's sign-in modal. */
export function shouldRedirectToWebsite(opts: {
  hostname: string;
  cookiesOk: boolean;
  search: string;
}): boolean {
  if (!REDIRECT_TO_SITE_SIGNIN) return false;
  if (!shouldUseSharedCookies(opts.hostname)) return false;
  if (!opts.cookiesOk) return false;
  if (new URLSearchParams(opts.search).get('local') === '1') return false;
  return true;
}

/** Checks that a Secure cookie can be written and read on the parent domain. */
export function cookiesWorkOnParentDomain(): boolean {
  try {
    if (typeof document === 'undefined') return false;
    if (!shouldUseSharedCookies(window.location.hostname)) return false;
    const name = 'ace_cookie_test';
    const attrs = 'domain=.atlantacreativeexchange.com; path=/; Secure; SameSite=Lax';
    document.cookie = `${name}=1; max-age=60; ${attrs}`;
    const ok = document.cookie.split('; ').some((c) => c.startsWith(`${name}=`));
    document.cookie = `${name}=; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; ${attrs}`;
    return ok;
  } catch {
    return false;
  }
}

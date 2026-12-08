import { cognitoUserPoolsTokenProvider } from 'aws-amplify/auth/cognito';
import { Amplify } from 'aws-amplify';
import { CookieStorage } from 'aws-amplify/utils';

const SHARED_DOMAIN = 'atlantacreativeexchange.com';

/** True for the ACE apex domain and its subdomains only. */
export function shouldUseSharedCookies(hostname: string): boolean {
  const h = (hostname || '').toLowerCase();
  return h === SHARED_DOMAIN || h.endsWith('.' + SHARED_DOMAIN);
}

/** Keep the Cognito session in cookies shared across ACE subdomains. Must run AFTER Amplify.configure: configure() resets token storage to localStorage. */
export function configureSharedSession(hostname: string): void {
  if (!shouldUseSharedCookies(hostname)) return;
  cognitoUserPoolsTokenProvider.setKeyValueStorage(
    new CookieStorage({
      domain: '.' + SHARED_DOMAIN,
      path: '/',
      expires: 30, // days (js-cookie)
      secure: true,
      sameSite: 'lax',
    })
  );
}

/** Configure Amplify, then (on ACE domains) switch token storage to shared cookies. Order matters. */
export function initAmplify(config: Parameters<typeof Amplify.configure>[0], hostname: string): void {
  Amplify.configure(config);
  configureSharedSession(hostname);
}

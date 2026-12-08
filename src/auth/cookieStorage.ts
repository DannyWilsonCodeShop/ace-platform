import { cognitoUserPoolsTokenProvider } from 'aws-amplify/auth/cognito';
import { CookieStorage } from 'aws-amplify/utils';

const SHARED_DOMAIN = 'atlantacreativeexchange.com';

/** True for the ACE apex domain and its subdomains only. */
export function shouldUseSharedCookies(hostname: string): boolean {
  const h = (hostname || '').toLowerCase();
  return h === SHARED_DOMAIN || h.endsWith('.' + SHARED_DOMAIN);
}

/** Keep the Cognito session in cookies shared across ACE subdomains. Call before Amplify.configure. */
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

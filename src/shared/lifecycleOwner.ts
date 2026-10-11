/**
 * Owner-stamp helper for ACE lifecycle models + Client (TECH_DEBT #20 / TD-1).
 *
 * These rows are created by the admin promotion path (promoteQuote.ts), the
 * admin billing flow (ProjectDetail/Tab5PaymentSetup), or a customer's own
 * portal action; none run through a backend Lambda. We stamp a server-TRUSTED
 * owner key on `ownerSub`, and the read rule keys on it
 * (allow.ownerDefinedIn('ownerSub').identityClaim('username')). The value is the
 * customer's canonical Cognito USERNAME == lowercased, trimmed email in this
 * pool (Invariant OWN-1) — the same identity the portal matches via
 * Client.cognitoUserId and the same claim the ACCESS token carries as `username`.
 * It must ALWAYS come from a trusted source (provisioning result, owning
 * Client/Project, or the customer's own verified token claim), NEVER from a
 * customer-supplied payload.
 *
 * Mirrors Green-Casting shared/profileDetailOwner.ts: a pure stamp helper,
 * unit-tested in isolation (no AWS). Difference: lowercases (email-based
 * Username) where #19 keeps a raw sub.
 */

/** Minimum sanity: an owner key is a non-empty, trimmed string. */
export function isValidOwnerSub(sub: unknown): sub is string {
  return typeof sub === 'string' && sub.trim().length > 0;
}

/**
 * Return the canonical owner key to stamp on a lifecycle write. Accepts ONLY a
 * server-trusted string (string | null | undefined — so a client-payload object
 * cannot be fed in without a visible cast). Lowercases + trims so the stored
 * value matches the access-token `username` claim case-insensitively
 * (Invariant OWN-1). Throws if empty/invalid so a mis-wired call can never
 * create an unreadable (ownerSub-less) row silently.
 */
export function lifecycleOwnerSub(ownerKey: string | null | undefined): string {
  if (!isValidOwnerSub(ownerKey)) {
    throw new TypeError('lifecycleOwnerSub: a server-trusted owner key is required');
  }
  return ownerKey.trim().toLowerCase();
}

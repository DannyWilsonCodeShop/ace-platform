// Team role rule. Keep in sync with infra/lambda/demo/auth.mjs in the site repo.
export function normalizeGroups(claim: unknown): string[] {
  const list: unknown[] = Array.isArray(claim)
    ? claim
    : String(claim ?? '').replace(/[[\]]/g, '').split(/[\s,]+/);
  return list.map((x) => String(x).trim()).filter(Boolean);
}

export function isTeamMember(groups: unknown): boolean {
  return normalizeGroups(groups).some((g) => g === 'owner' || g === 'manager');
}

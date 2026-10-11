/**
 * Tiny reusable wrapper around createProjectEvent for dropping a best-effort
 * activity-log entry. Mirrors the note helpers' posture: swallow errors so the
 * caller's primary action still succeeds if the log write fails. Shared by the
 * meeting and demo lifecycle flows so they don't duplicate the CRUD call.
 */
import { createProjectEvent } from '../utils/api';
import { isValidOwnerSub } from '../shared/lifecycleOwner';

/**
 * TD-1 (TECH_DEBT #20): `ownerSub` is an OPTIONAL TRAILING param so all existing
 * call sites compile unchanged. This log is best-effort/swallowing, so we do
 * NOT throw on a missing owner key — we stamp `ownerSub` only when it is a valid
 * server-trusted value, otherwise we write a staff-readable-only event (the
 * customer simply won't see that one activity row — an acceptable, bounded
 * degradation for a best-effort log).
 */
export async function logProjectEvent(
  projectId: string,
  actor: string,
  message: string,
  pageKey?: string,
  ownerSub?: string,
): Promise<void> {
  try {
    await createProjectEvent({
      projectId,
      actor,
      message,
      pageKey,
      ...(isValidOwnerSub(ownerSub) ? { ownerSub } : {}),
    });
  } catch (err) {
    console.error('logProjectEvent failed:', err);
  }
}

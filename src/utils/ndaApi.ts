/**
 * NDA API client (ACE-NDAHandler behind the HTTP API Gateway).
 * Direct fetch with the Cognito access token. Never uses aws-amplify generateClient.
 */
import { fetchAuthSession } from 'aws-amplify/auth';
import { BOOKING_API } from './bookingApi';
import type { NdaRow } from './ndaStatus';
export const MAX_PDF_BYTES = 10485760;
export type NdaKind = 'signed' | 'client';
export interface LeadStatusApi { status: 'not_sent' | 'sent' | 'signed'; sentAt: string | null; signedAt: string | null }
const MESSAGES: Record<string, string> = {
  unauthorized: 'Please sign in again.',
  forbidden: 'You do not have permission to do this.',
  invalid_input: 'Something about that request was not valid.',
  lead_not_found: 'That lead could not be found.',
  no_valid_email: 'This lead does not have a valid email address.',
  send_failed: 'The email could not be sent. Nothing was recorded. Please try again.',
  file_missing: 'The file did not finish uploading. Please try again.',
  not_a_pdf: 'That file is not a PDF, so it was not saved.',
  not_found: 'That item could not be found.',
  no_file: 'There is no file to download for this entry.',
  not_pending: 'That upload was already handled.',
  server_error: 'Something went wrong on our side. Please try again.',
};
async function call(method: string, path: string, body?: unknown) {
  const session = await fetchAuthSession();
  const token = session.tokens?.accessToken?.toString() || '';
  const res = await fetch(`${BOOKING_API}/nda/admin/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(MESSAGES[json.error] || `Request failed (${res.status})`);
  return json;
}
/** Throws a plain-language Error before any network call if the file is not an acceptable PDF. */
export function checkPdfFile(file: { name: string; type: string; size: number }) {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!isPdf) throw new Error('Please choose a PDF file.');
  if (file.size < 1) throw new Error('That file is empty.');
  if (file.size > MAX_PDF_BYTES) throw new Error('That file is too big. PDF files can be up to 10 MB.');
}
async function putFile(uploadUrl: string, file: File) {
  let res: Response;
  try { res = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/pdf' }, body: file }); }
  catch { throw new Error('The upload could not be completed. Check your connection and try again.'); }
  if (!res.ok) throw new Error('The upload did not go through. Please try again.');
}
export const sendNda = (leadId: string, dryRun?: boolean): Promise<{ success?: boolean; dryRun?: boolean; ndaId?: string; to: string; sentAt?: string }> =>
  call('POST', 'send', dryRun ? { leadId, dryRun: true } : { leadId });
export const listNdas = async (leadId?: string): Promise<{ items: NdaRow[]; leadStatus?: LeadStatusApi }> =>
  call('GET', leadId ? `list?leadId=${encodeURIComponent(leadId)}` : 'list');
export const getDownloadUrl = async (ndaId: string): Promise<string> => (await call('GET', `download-url?ndaId=${encodeURIComponent(ndaId)}`)).url;
export async function openNdaDownload(ndaId: string) {
  window.open(await getDownloadUrl(ndaId), '_blank', 'noopener');
}
export async function uploadPdf(file: File, kind: NdaKind, leadId: string) {
  checkPdfFile(file);
  const { ndaId, uploadUrl } = await call('POST', 'upload-url', { leadId, kind, size: file.size });
  await putFile(uploadUrl, file);
  return call('POST', 'confirm', { ndaId }) as Promise<{ success: boolean; ndaId: string; nda: NdaRow; leadStatus: LeadStatusApi }>;
}
export async function uploadTemplate(file: File) {
  checkPdfFile(file);
  const { uploadId, uploadUrl } = await call('POST', 'template-upload-url', { size: file.size });
  await putFile(uploadUrl, file);
  return call('POST', 'template-confirm', { uploadId });
}

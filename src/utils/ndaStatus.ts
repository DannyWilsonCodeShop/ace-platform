/** NDA status for a lead, mirroring leadStatus() in the ACE-NDAHandler Lambda. */
export interface NdaRow {
  ndaId: string; leadId: string; clientName?: string; kind: 'sent' | 'signed' | 'client';
  status: 'sent' | 'signed' | string; sentAt?: string; signedAt?: string; uploadedBy?: string;
  source?: 'admin' | 'client'; size?: number; createdAt: string; hasFile: boolean;
}
export interface NdaStatus { label: 'Not sent' | 'Sent' | 'Signed'; date?: string }
const latest = (dates: (string | undefined)[]) => dates.filter(Boolean).sort().pop();
export function leadNdaStatus(rows: Pick<NdaRow, 'status' | 'sentAt' | 'signedAt' | 'createdAt'>[]): NdaStatus {
  const signed = rows.filter((r) => r.status === 'signed');
  if (signed.length) return { label: 'Signed', date: latest(signed.map((r) => r.signedAt || r.createdAt)) };
  const sent = rows.filter((r) => r.status === 'sent');
  if (sent.length) return { label: 'Sent', date: latest(sent.map((r) => r.sentAt || r.createdAt)) };
  return { label: 'Not sent' };
}
export function formatNdaDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric' }).format(d);
}
export const statusText = (s: NdaStatus) => (s.label === 'Not sent' || !s.date ? s.label : `${s.label} on ${formatNdaDate(s.date)}`);

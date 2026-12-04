import { describe, it, expect } from 'vitest';
import { leadNdaStatus, formatNdaDate, statusText } from './ndaStatus';
const sent = (t: string) => ({ status: 'sent', sentAt: t, createdAt: t });
const signed = (t: string) => ({ status: 'signed', signedAt: t, createdAt: t });
describe('leadNdaStatus', () => {
  it('is Not sent with no rows', () => { expect(leadNdaStatus([])).toEqual({ label: 'Not sent' }); });
  it('is Sent with the latest sent date', () => {
    expect(leadNdaStatus([sent('2025-01-01T10:00:00Z'), sent('2025-02-01T10:00:00Z')])).toEqual({ label: 'Sent', date: '2025-02-01T10:00:00Z' });
  });
  it('is Signed once a signed row exists', () => {
    expect(leadNdaStatus([sent('2025-01-01T10:00:00Z'), signed('2025-01-05T10:00:00Z')]).label).toBe('Signed');
  });
  it('a send after Signed stays Signed', () => {
    expect(leadNdaStatus([signed('2025-01-05T10:00:00Z'), sent('2025-03-01T10:00:00Z')])).toEqual({ label: 'Signed', date: '2025-01-05T10:00:00Z' });
  });
  it('ignores pending and rejected rows', () => {
    expect(leadNdaStatus([{ status: 'pending', createdAt: '2025-01-01T00:00:00Z' }, { status: 'rejected', createdAt: '2025-01-02T00:00:00Z' }]).label).toBe('Not sent');
  });
  it('formats text and dates', () => {
    expect(formatNdaDate('2025-02-01T15:00:00Z')).toBe('Feb 1, 2025');
    expect(formatNdaDate('nope')).toBe('');
    expect(statusText({ label: 'Signed', date: '2025-02-01T15:00:00Z' })).toBe('Signed on Feb 1, 2025');
    expect(statusText({ label: 'Not sent' })).toBe('Not sent');
  });
});

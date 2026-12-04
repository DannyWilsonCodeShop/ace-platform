import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: async () => ({ tokens: { accessToken: 'tok' } }),
}));
import { linkBooking, listLeadBookings, pickCall, type Booking } from './bookingApi';

function stubFetch(body: any = {}) {
  const fn = vi.fn(async () => ({ ok: true, status: 200, json: async () => body }));
  vi.stubGlobal('fetch', fn);
  return fn;
}
beforeEach(() => { vi.unstubAllGlobals(); });

const b = (id: string, start: string, status: 'confirmed' | 'cancelled' = 'confirmed'): Booking => ({
  id, start, end: new Date(Date.parse(start) + 1800000).toISOString(), name: 'n', email: 'e', phone: 'p', status,
});

describe('booking lead link api', () => {
  it('links with POST /booking/admin/link and the Bearer token', async () => {
    const fn = stubFetch({ success: true });
    await linkBooking('b1', 'l1');
    const [url, init] = fn.mock.calls[0] as any;
    expect(url).toMatch(/\/booking\/admin\/link$/);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body)).toEqual({ bookingId: 'b1', leadId: 'l1' });
  });
  it('lists a lead\'s bookings with the leadId query', async () => {
    const fn = stubFetch({ bookings: [] });
    await listLeadBookings('a b');
    expect((fn.mock.calls[0] as any)[0]).toMatch(/\/booking\/admin\/bookings\?leadId=a%20b$/);
  });
  it('pickCall prefers the next upcoming booked call, then the latest, then cancelled', () => {
    const now = Date.parse('2030-01-10T12:00:00Z');
    const past = b('p', '2030-01-01T15:00:00Z');
    const next = b('n', '2030-01-12T15:00:00Z');
    const later = b('l', '2030-01-20T15:00:00Z');
    expect(pickCall([later, past, next], now)?.id).toBe('n');
    expect(pickCall([past], now)?.id).toBe('p');
    expect(pickCall([b('c', '2030-01-12T15:00:00Z', 'cancelled'), past], now)?.id).toBe('p');
    expect(pickCall([b('c', '2030-01-12T15:00:00Z', 'cancelled')], now)?.id).toBe('c');
    expect(pickCall([], now)).toBeNull();
  });
});

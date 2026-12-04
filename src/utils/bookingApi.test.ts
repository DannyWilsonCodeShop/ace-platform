import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: async () => ({ tokens: { accessToken: 'tok' } }),
}));
import { linkBooking, listLeadBookings, pickCall, getBookingLink, type Booking } from './bookingApi';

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
  it('gets the lead booking link with POST /booking/admin/booking-link and the Bearer token', async () => {
    const url = 'https://atlantacreativeexchange.com/book.html#t=' + 'a'.repeat(43);
    const fn = stubFetch({ url, created: false });
    expect(await getBookingLink('l1')).toBe(url);
    const [u, init] = fn.mock.calls[0] as any;
    expect(u).toMatch(/\/booking\/admin\/booking-link$/);
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body)).toEqual({ leadId: 'l1' });
  });
  it('rejects a booking link that is not ours', async () => {
    stubFetch({ url: 'https://evil.example/book.html#t=' + 'a'.repeat(43) });
    await expect(getBookingLink('l1')).rejects.toThrow('Unexpected booking link');
    stubFetch({ url: 'javascript:alert(1)' });
    await expect(getBookingLink('l1')).rejects.toThrow();
  });
  it('surfaces the API error (e.g. 401) from the booking-link route', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401, json: async () => ({ error: 'unauthorized' }) })));
    await expect(getBookingLink('l1')).rejects.toThrow('unauthorized');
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

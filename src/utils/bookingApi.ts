/**
 * Call-booking API client (ACE-BookingHandler behind the HTTP API Gateway).
 * Direct fetch with the Cognito access token, same approach as api.ts.
 * Never uses aws-amplify generateClient.
 */
import { fetchAuthSession } from 'aws-amplify/auth';

export const BOOKING_API = 'https://zuq0ae5dqf.execute-api.us-east-1.amazonaws.com';
export const TZ = 'America/New_York';

export interface Window { start: string; end: string }
export interface BookingConfig { weekly: Record<string, Window[]>; openDays: 7 | 14; noticeMode: 'nextDay' | 'hours'; minNoticeMin: number }
export interface AdminSlot { start: string; end: string; status: 'open' | 'blocked' | 'booked' }
export interface Booking {
  id: string; start: string; end: string; name: string; email: string; phone: string; note?: string;
  status: 'confirmed' | 'cancelled'; provider?: string; meetLink?: string;
  leadId?: string; leadName?: string;
}

async function call(method: string, path: string, body?: unknown) {
  const session = await fetchAuthSession();
  const token = session.tokens?.accessToken?.toString() || '';
  const res = await fetch(`${BOOKING_API}/booking/admin/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json;
}

export const getBookingConfig = async (): Promise<BookingConfig> => (await call('GET', 'config')).config;
export const saveBookingConfig = async (config: BookingConfig): Promise<BookingConfig> => (await call('PUT', 'config', { config })).config;
export const listAdminSlots = async (): Promise<AdminSlot[]> => (await call('GET', 'slots')).slots;
export const setBlocked = (target: { start: string } | { date: string }, blocked: boolean) => call('POST', 'block', { ...target, blocked });
export const setExtraSlot = (start: string, on: boolean) => call('POST', 'extra', { start, on });
export const listBookings = async (): Promise<Booking[]> => (await call('GET', 'bookings')).bookings;
/** All bookings (past, future, cancelled) linked to one lead. */
export const listLeadBookings = async (leadId: string): Promise<Booking[]> =>
  (await call('GET', `bookings?leadId=${encodeURIComponent(leadId)}`)).bookings;
export const linkBooking = (bookingId: string, leadId: string) => call('POST', 'link', { bookingId, leadId });
/** The call to show on a lead: next upcoming booked call, else the latest booked, else the latest cancelled. */
export function pickCall(list: Booking[], now = Date.now()): Booking | null {
  const byStart = [...list].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const live = byStart.filter((b) => b.status !== 'cancelled');
  return live.find((b) => Date.parse(b.end) >= now) || live[live.length - 1] || byStart[byStart.length - 1] || null;
}
const BOOKING_LINK_RE = /^https:\/\/atlantacreativeexchange\.com\/book\.html#t=[A-Za-z0-9_-]{43}$/;
/** The lead's personal booking link (created the first time, then the same link every time). */
export async function getBookingLink(leadId: string): Promise<string> {
  const { url } = await call('POST', 'booking-link', { leadId });
  if (typeof url !== 'string' || !BOOKING_LINK_RE.test(url)) throw new Error('Unexpected booking link');
  return url;
}
export const cancelBooking = (start: string, id: string) => call('POST', 'cancel', { start, id });

// --- Eastern time helpers (DST-safe via Intl) ---
const parts = (ms: number) => {
  const o: Record<string, string> = {};
  new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(new Date(ms)).forEach((p) => { o[p.type] = p.value; });
  return o;
};
export const etDateKey = (iso: string) => { const p = parts(Date.parse(iso)); return `${p.year}-${p.month}-${p.day}`; };
export const etTime = (iso: string) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
export const etDayLabel = (iso: string) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'long', month: 'short', day: 'numeric' }).format(new Date(iso));
export const etFull = (iso: string) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(new Date(iso));

/** 'YYYY-MM-DD' + 'HH:MM' Eastern -> UTC ISO string, or null when that time does not exist (DST gap). */
export function etToUtcIso(date: string, time: string): string | null {
  const [y, m, d] = date.split('-').map(Number); const [h, mi] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, h, mi);
  const off = (ms: number) => { const p = parts(ms); return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(ms / 60000) * 60000); };
  const utc = wall - off(wall - off(wall));
  const p = parts(utc);
  if (+p.year !== y || +p.month !== m || +p.day !== d || +p.hour !== h || +p.minute !== mi) return null;
  return new Date(utc).toISOString().replace('.000Z', 'Z');
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { listQuotes } from '../utils/api';
import { CalendarClock, Copy, Trash2, Plus } from 'lucide-react';
import {
  getBookingConfig, saveBookingConfig, listAdminSlots, setBlocked, setExtraSlot, listBookings, cancelBooking, linkBooking,
  etDateKey, etTime, etDayLabel, etFull, etToUtcIso,
  type AdminSlot, type Booking, type BookingConfig, type Window,
} from '../utils/bookingApi';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const BOOK_URL = 'https://atlantacreativeexchange.com/book.html';

function LinkLead({ booking, onLink }: { booking: Booking; onLink: (leadId: string) => void }) {
  const [open, setOpen] = useState(false);
  const [leads, setLeads] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (open && leads.length === 0) listQuotes().then(setLeads).catch((e) => setErr(e?.message || 'Could not load leads'));
  }, [open, leads.length]);
  const term = q.trim().toLowerCase();
  const matches = term
    ? leads.filter((l) => `${l.firstName || ''} ${l.lastName || ''} ${l.email || ''}`.toLowerCase().includes(term)).slice(0, 8)
    : [];
  if (!open) return <button className="btn-secondary min-h-[44px]" onClick={() => setOpen(true)}>Link to lead</button>;
  return (
    <div className="w-full space-y-2">
      <input className="input w-full min-h-[44px]" placeholder="Search leads by name or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search leads" />
      {err && <div className="text-red-400 text-xs">{err}</div>}
      {matches.map((l) => (
        <button key={l.id} disabled={l.id === booking.leadId} className="block w-full text-left text-sm px-3 py-2 rounded-lg border border-ace-border hover:border-ace-purple disabled:opacity-50"
          onClick={() => { onLink(l.id); setOpen(false); setQ(''); }}>
          {l.firstName} {l.lastName} &middot; {l.email}
        </button>
      ))}
      {term && matches.length === 0 && !err && <div className="text-ace-muted text-xs">No matching leads.</div>}
      <button className="text-xs text-ace-muted" onClick={() => setOpen(false)}>Close</button>
    </div>
  );
}

export default function Availability() {
  const [config, setConfig] = useState<BookingConfig | null>(null);
  const [slots, setSlots] = useState<AdminSlot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [extraDate, setExtraDate] = useState('');
  const [extraTime, setExtraTime] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [c, s, b] = await Promise.all([getBookingConfig(), listAdminSlots(), listBookings()]);
      setConfig(c); setSlots(s); setBookings(b.filter((x) => x.status === 'confirmed')); setError('');
    } catch (e: any) { setError(e.message || 'Could not load'); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const days = useMemo(() => {
    const m = new Map<string, AdminSlot[]>();
    slots.forEach((s) => { const k = etDateKey(s.start); m.set(k, [...(m.get(k) || []), s]); });
    return [...m.entries()];
  }, [slots]);

  async function run(fn: () => Promise<unknown>, ok?: string) {
    try { await fn(); setMsg(ok || ''); setError(''); await refresh(); } catch (e: any) { setError(e.message || 'Failed'); }
  }

  function setWindow(wd: number, i: number, patch: Partial<Window>) {
    if (!config) return;
    const list = [...(config.weekly[String(wd)] || [])];
    list[i] = { ...list[i], ...patch };
    setConfig({ ...config, weekly: { ...config.weekly, [String(wd)]: list } });
  }
  function addWindow(wd: number) {
    if (!config) return;
    const list = [...(config.weekly[String(wd)] || []), { start: '10:00', end: '14:00' }];
    setConfig({ ...config, weekly: { ...config.weekly, [String(wd)]: list } });
  }
  function removeWindow(wd: number, i: number) {
    if (!config) return;
    const list = (config.weekly[String(wd)] || []).filter((_, j) => j !== i);
    setConfig({ ...config, weekly: { ...config.weekly, [String(wd)]: list } });
  }

  if (!config) return <div className="text-ace-muted">{error || 'Loading...'}</div>;

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><CalendarClock size={24} /> Call availability</h1>
        <p className="text-ace-muted text-sm mt-1">30-minute calls with a 5-minute buffer. All times Eastern Time.</p>
      </div>
      {error && <div className="card text-red-400">{error}</div>}
      {msg && <div className="card text-ace-cyan">{msg}</div>}

      <div className="card flex flex-wrap items-center gap-3">
        <span className="text-sm text-ace-muted break-all">{BOOK_URL}</span>
        <button className="btn-secondary flex items-center gap-2 min-h-[44px]" onClick={() => navigator.clipboard.writeText(BOOK_URL).then(() => setMsg('Link copied'))}>
          <Copy size={16} /> Copy booking link
        </button>
      </div>

      <section className="card space-y-4">
        <h2 className="text-lg font-semibold">Weekly hours</h2>
        {DAYS.map((name, wd) => {
          const wins = config.weekly[String(wd)] || [];
          return (
            <div key={wd} className="flex flex-wrap items-start gap-3 border-b border-ace-border pb-3 last:border-0">
              <div className="w-28 pt-3 text-sm font-medium">{name}</div>
              <div className="flex-1 space-y-2 min-w-[240px]">
                {wins.length === 0 && <div className="pt-3 text-sm text-ace-muted">Not available</div>}
                {wins.map((w, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input type="time" className="input min-h-[44px]" value={w.start} onChange={(e) => setWindow(wd, i, { start: e.target.value })} aria-label={`${name} start`} />
                    <span className="text-ace-muted">to</span>
                    <input type="time" className="input min-h-[44px]" value={w.end} onChange={(e) => setWindow(wd, i, { end: e.target.value })} aria-label={`${name} end`} />
                    <button className="p-3 text-ace-muted hover:text-white" onClick={() => removeWindow(wd, i)} aria-label={`Remove ${name} window`}><Trash2 size={16} /></button>
                  </div>
                ))}
              </div>
              <button className="btn-secondary flex items-center gap-1 min-h-[44px]" onClick={() => addWindow(wd)}><Plus size={14} /> Add hours</button>
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <label className="text-sm">Show prospects
            <select className="input ml-2 min-h-[44px]" value={config.openDays} onChange={(e) => setConfig({ ...config, openDays: Number(e.target.value) === 14 ? 14 : 7 })}>
              <option value={7}>next 7 days</option><option value={14}>next 14 days</option>
            </select>
          </label>
          <label className="text-sm">Minimum notice
            <select className="input ml-2 min-h-[44px]" value={config.noticeMode} onChange={(e) => setConfig({ ...config, noticeMode: e.target.value === 'hours' ? 'hours' : 'nextDay' })}>
              <option value="nextDay">Next day (no same-day calls)</option><option value="hours">Hours of notice</option>
            </select>
          </label>
          {config.noticeMode === 'hours' && (
            <label className="text-sm">Hours
              <input type="number" min={0} max={168} className="input ml-2 w-24 min-h-[44px]" value={Math.round(config.minNoticeMin / 60)}
                onChange={(e) => setConfig({ ...config, minNoticeMin: Math.max(0, Number(e.target.value) || 0) * 60 })} />
            </label>
          )}
          <p className="basis-full text-xs text-ace-muted">{config.noticeMode === 'nextDay'
            ? 'Prospects can book from 12:00 AM Eastern tomorrow onward. Today is never offered.'
            : 'Prospects can book any open time at least this many hours from now.'}</p>
          <button className="btn-primary min-h-[44px]" onClick={() => run(async () => setConfig(await saveBookingConfig(config)), 'Weekly hours saved')}>Save hours</button>
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="text-lg font-semibold">Next 14 days</h2>
        <p className="text-sm text-ace-muted">Tap a time to block or reopen it. Booked times are locked.</p>
        {days.length === 0 && <div className="text-ace-muted text-sm">No slots generated. Add weekly hours or a specific time below.</div>}
        {days.map(([key, list]) => {
          const allBlocked = list.filter((s) => s.status !== 'booked').every((s) => s.status === 'blocked');
          return (
            <div key={key}>
              <div className="flex items-center justify-between mb-2">
                <div className="font-medium">{etDayLabel(list[0].start)}</div>
                <button className="btn-secondary min-h-[44px]" onClick={() => run(() => setBlocked({ date: key }, !allBlocked))}>{allBlocked ? 'Unblock day' : 'Block day'}</button>
              </div>
              <div className="flex flex-wrap gap-2">
                {list.map((s) => (
                  <button key={s.start} disabled={s.status === 'booked'} onClick={() => run(() => setBlocked({ start: s.start }, s.status === 'open'))}
                    className={`min-h-[44px] px-3 rounded-lg text-sm border ${s.status === 'open' ? 'border-ace-cyan text-white' : s.status === 'blocked' ? 'border-ace-border text-ace-muted line-through' : 'border-ace-purple bg-ace-purple/20 text-white'}`}>
                    {etTime(s.start)}{s.status === 'booked' ? ' (booked)' : ''}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <div className="flex flex-wrap items-end gap-3 border-t border-ace-border pt-4">
          <label className="text-sm">Add a specific time (ET)
            <input type="date" className="input block min-h-[44px]" value={extraDate} onChange={(e) => setExtraDate(e.target.value)} />
          </label>
          <input type="time" className="input min-h-[44px]" value={extraTime} onChange={(e) => setExtraTime(e.target.value)} aria-label="Time" />
          <button className="btn-primary min-h-[44px]" disabled={!extraDate || !extraTime} onClick={() => {
            const utc = etToUtcIso(extraDate, extraTime);
            if (!utc) { setError('That time does not exist (daylight saving change).'); return; }
            run(() => setExtraSlot(utc, true), 'Time added');
          }}>Add time</button>
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-semibold">Upcoming bookings ({bookings.length})</h2>
        {bookings.length === 0 && <div className="text-ace-muted text-sm">No upcoming calls.</div>}
        {bookings.map((b) => (
          <div key={b.id} className="border-b border-ace-border pb-3 last:border-0 flex flex-wrap items-start justify-between gap-3">
            <div className="text-sm">
              <div className="font-medium">{etFull(b.start)}</div>
              <div>{b.name} &middot; {b.email} &middot; {b.phone}</div>
              {b.note && <div className="text-ace-muted mt-1">{b.note}</div>}
              <div className="mt-1">Lead: {b.leadId ? <Link className="text-ace-cyan" to={`/quotes/${b.leadId}`}>{b.leadName || 'View lead'}</Link> : <span className="text-ace-muted">not linked</span>}</div>
              {b.meetLink ? <a className="text-ace-cyan" href={b.meetLink} target="_blank" rel="noreferrer">Google Meet link</a> : <span className="text-ace-muted">Phone call</span>}
            </div>
            <div className="flex flex-wrap gap-2 items-start">
            <LinkLead booking={b} onLink={(leadId) => run(() => linkBooking(b.id, leadId), 'Booking linked to lead')} />
            <button className="btn-secondary min-h-[44px]" onClick={() => {
              if (window.confirm(`Cancel the call with ${b.name}? They will be emailed.`)) run(() => cancelBooking(b.start, b.id), 'Booking cancelled');
            }}>Cancel call</button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

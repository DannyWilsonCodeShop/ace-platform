import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getQuote, updateQuote, listCampaigns, listCampaignStepsByCampaign, sendQuoteEmail } from '../utils/api';
import { openQuoteAsDeal } from '../projects/promoteQuote';
import { enrollClient, sendCampaignStep } from '../campaigns/campaigns';
import { ArrowLeft, MapPin, Music, Mic, Users, DollarSign, Brain, CheckCircle, XCircle, Calendar, Clock, Briefcase, Link2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { listLeadBookings, pickCall, etFull, getBookingLink, type Booking } from '../utils/bookingApi';
import NdaPanel from '../components/NdaPanel';
import LeadDemoPanel from '../components/LeadDemoPanel';
import { splitNotes, joinNotes, type LeadTerms } from '../utils/leadTerms';

const statusOptions = ['new', 'reviewed', 'call_scheduled', 'quoted', 'accepted', 'declined', 'expired'];
const statusLabels: Record<string, string> = { call_scheduled: 'Call scheduled' };
const statusColors: Record<string, string> = {
  new: 'badge-new', reviewed: 'badge-reviewed', call_scheduled: 'badge-reviewed', quoted: 'badge-quoted',
  accepted: 'badge-accepted', declined: 'badge-declined', expired: 'badge-declined',
};

function Field({ label, value }: { label: string; value: any }) {
  const display = value === null || value === undefined || value === 'null' || value === 'True' || value === true
    ? '—' : String(value) || '—';
  return (
    <div className="py-2 border-b border-[rgba(255,255,255,0.03)] last:border-0">
      <span className="text-ace-muted text-xs uppercase tracking-wide">{label}</span>
      <div className="text-sm mt-0.5">{display}</div>
    </div>
  );
}

export default function QuoteDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [quote, setQuote] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [call, setCall] = useState<Booking | null>(null);
  const [bookingLink, setBookingLink] = useState<{ state: 'idle' | 'working' | 'copied' | 'manual' | 'error'; url?: string; error?: string }>({ state: 'idle' });
  const [saving, setSaving] = useState(false);
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState<LeadTerms | null>(null);
  const [quotedAmount, setQuotedAmount] = useState('');
  // Project (app/website) quote email fields, typed by the owner.
  const [scopeSummary, setScopeSummary] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [clientNotes, setClientNotes] = useState('');

  useEffect(() => {
    if (!id) return;
    getQuote(id).then(data => {
      setQuote(data);
      const split = splitNotes(data?.internalNotes);
      setNotes(split.text);
      setTerms(split.terms);
      setQuotedAmount(data?.quotedAmount?.toString() || '');
    }).catch(err => { console.error(err); setLoadError(err?.message || 'Unknown error'); }).finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!id) return;
    listLeadBookings(id).then(l => setCall(pickCall(l))).catch(() => setCall(null));
  }, [id]);
  const handleUpdateStatus = async (status: string) => {
    if (!id) return;
    setSaving(true);
    try { await updateQuote({ id, status }); setQuote({ ...quote, status }); }
    catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  // Personal booking link for outreach emails: created once per lead, then reused.
  const handleCopyBookingLink = async () => {
    if (!id) return;
    setBookingLink({ state: 'working' });
    let url: string;
    try { url = await getBookingLink(id); }
    catch (e: any) { setBookingLink({ state: 'error', error: e?.message || 'Could not get the booking link' }); return; }
    try { await navigator.clipboard.writeText(url); setBookingLink({ state: 'copied', url }); }
    catch { setBookingLink({ state: 'manual', url }); }
  };

  // Decline a quote and best-effort enroll the lead into an active
  // trigger='quote_declined' drip campaign. Enrollment NEVER blocks the status
  // change (try/catch, and the status update runs first).
  const handleDecline = async () => {
    await handleUpdateStatus('declined');
    try {
      if (!quote?.email) return;
      const campaigns = await listCampaigns();
      const campaign = (campaigns || []).find(
        (c: any) => c.trigger === 'quote_declined' && c.status === 'active',
      );
      if (!campaign) return;
      const name = `${quote.firstName || ''} ${quote.lastName || ''}`.trim();
      await enrollClient({ campaign, email: quote.email, name });
      const steps = await listCampaignStepsByCampaign(campaign.id);
      const first = [...(steps || [])].sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0))[0];
      if (first) {
        await sendCampaignStep({ step: first, recipientEmail: quote.email, recipientName: name });
      }
    } catch (err) {
      console.error('quote_declined campaign enroll failed:', err);
    }
  };

  // "Open as deal" is the implicit-conversion spine (design §2): find-or-create
  // the Client, link Quote.clientId, set stage='quote_requested', and route to
  // the Tab-1 client workspace. It creates NO Project (that happens later in
  // the workspace). Accept is wired to the same action — it is no longer the
  // project-creating step.
  const handleOpenAsDeal = async () => {
    if (!quote) return;
    setSaving(true);
    try {
      const { clientId } = await openQuoteAsDeal(quote);
      setQuote({ ...quote, clientId });
      navigate('/clients/' + clientId);
    } catch (err: any) {
      console.error(err);
      alert('Could not open this quote as a deal: ' + (err?.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!id) return;
    setSaving(true);
    try { await updateQuote({ id, internalNotes: joinNotes(notes, terms), quotedAmount: quotedAmount ? parseFloat(quotedAmount) : null }); }
    catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const handleSaveTerms = async (next: LeadTerms) => {
    if (!id) return;
    await updateQuote({ id, internalNotes: joinNotes(notes, next) });
    setTerms(next);
  };

  const handleSendQuoteToClient = async () => {
    if (!quote) return;
    const isDigital = quote.serviceType === 'digital';
    if (isDigital ? !(scopeSummary.trim() || recommendation.trim()) : !quotedAmount) return;
    setSaving(true);
    try {
      const amount = quotedAmount ? parseFloat(quotedAmount) : 0;
      const payload = isDigital
        ? {
            quoteId: id,
            scopeSummary: scopeSummary.trim(),
            recommendation: recommendation.trim(),
            amount: amount > 0 ? amount : undefined,
            paymentTerms: amount > 0 ? paymentTerms.trim() : '',
            notes: clientNotes.trim(),
          }
        : {
            quoteId: id,
            clientName: `${quote.firstName} ${quote.lastName}`,
            clientEmail: quote.email,
            eventType: quote.eventType,
            eventDates: eventDates,
            services: services,
            venueName: quote.venueName,
            roomSize: quote.roomSize,
            lineItems: [{ description: services.join(' + ') || 'Services', quantity: 1, unitPrice: amount, total: amount }],
            subtotal: amount,
            discount: 0,
            total: amount,
            depositRequired: Math.round(amount * 0.5),
            notes: notes || '',
            validUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
          };
      // Throws unless the Lambda confirms the email was sent.
      await sendQuoteEmail(payload);
      alert(`Quote sent to ${quote.email}!`);
      await handleUpdateStatus('quoted');
    } catch (err: any) {
      console.error(err);
      alert('The quote was not sent: ' + (err?.message || 'Unknown error'));
    }
    finally { setSaving(false); }
  };
  if (loading) return <div className="text-ace-muted">Loading quote...</div>;
  if (loadError) return <div className="card border-red-500/40 text-red-400 text-sm" role="alert">Could not load this lead: {loadError}. It is not deleted; reload to retry.</div>;
  if (!quote) return <div className="text-ace-muted">Quote not found.</div>;

  // Parse JSON fields safely
  const eventDates = (() => { try { const p = typeof quote.eventDates === 'string' ? JSON.parse(quote.eventDates) : quote.eventDates; return Array.isArray(p) ? p : []; } catch { return []; } })();
  const perDayDetails = (() => { try { if (!quote.perDayDetails || quote.perDayDetails === 'True' || quote.perDayDetails === true) return []; const p = typeof quote.perDayDetails === 'string' ? JSON.parse(quote.perDayDetails) : quote.perDayDetails; return Array.isArray(p) ? p : []; } catch { return []; } })();
  const services = Array.isArray(quote.services) ? quote.services.filter(Boolean) : [];
  const isEvent = quote.serviceType !== 'digital';

  return (
    <div className="max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate('/quotes')} className="text-ace-muted hover:text-white"><ArrowLeft size={20} /></button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{quote.firstName} {quote.lastName}</h1>
          <p className="text-ace-muted text-sm">{quote.email} • {quote.phone}</p>
        </div>
        <span className={`badge ${statusColors[quote.status || 'new']}`}>{statusLabels[quote.status || 'new'] || quote.status || 'new'}</span>
      </div>

      {id && <LeadDemoPanel leadId={id} terms={terms} onSaveTerms={handleSaveTerms} />}
      {/* Status */}
      <div className="card mb-6">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-ace-muted mr-2">Status:</span>
          {statusOptions.map(s => (
            <button key={s} onClick={() => handleUpdateStatus(s)} disabled={saving}
              className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${quote.status === s ? 'border-ace-purple bg-ace-purple/15 text-white' : 'border-[rgba(255,255,255,0.06)] text-ace-muted hover:text-white'}`}>
              {statusLabels[s] || s}
            </button>
          ))}
        </div>
      </div>

      {call && (
        <div className="card mb-6">
          <h2 className="text-lg font-semibold mb-2 flex items-center gap-2"><Calendar size={18} className="text-ace-cyan" /> Call</h2>
          <div className="text-sm space-y-1">
            <div>{etFull(call.start)}</div>
            <div className={call.status === 'cancelled' ? 'text-red-400' : 'text-ace-cyan'}>{call.status === 'cancelled' ? 'Cancelled' : 'Booked'}</div>
            {call.meetLink
              ? <a className="text-ace-cyan" href={call.meetLink} target="_blank" rel="noreferrer">Google Meet link</a>
              : <span className="text-ace-muted">Phone call</span>}
          </div>
        </div>
      )}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">

          {/* Dates */}
          {isEvent && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <Calendar size={18} className="text-ace-cyan" />
                Event Date{eventDates.length > 1 ? `s (${eventDates.length} days)` : ''}
              </h2>
              {eventDates.length > 0 ? eventDates.map((d: any, i: number) => (
                <div key={i} className="flex items-center gap-3 p-3 bg-[#0e0e0e] rounded-lg mb-2">
                  <span className="text-ace-cyan font-semibold text-sm">Day {i + 1}</span>
                  <span className="text-sm">{d.date ? format(parseISO(d.date), 'EEEE, MMMM d, yyyy') : '—'}</span>
                  <span className="text-ace-muted text-sm flex items-center gap-1"><Clock size={12}/> {d.startTime || '—'} – {d.endTime || '—'}</span>
                </div>
              )) : <p className="text-ace-muted text-sm">No dates provided</p>}
            </div>
          )}

          {/* Event Details - ALL fields shown */}
          {isEvent && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2"><Music size={18} className="text-ace-cyan" /> Event Details</h2>
              <Field label="Event Type" value={quote.eventType} />
              <Field label="Services Requested" value={services.join(', ')} />
              <Field label="Same Services All Dates" value={quote.sameServicesAllDates === true || quote.sameServicesAllDates === 'true' ? 'Yes' : quote.sameServicesAllDates === false ? 'No' : quote.sameServicesAllDates} />
              <Field label="Genre / Vibe" value={quote.genre} />
              <Field label="Band Type" value={quote.bandType} />
              <Field label="Speeches / Toasts" value={quote.speeches} />
              <Field label="Budget" value={quote.budget} />
            </div>
          )}

          {/* Per-Day Breakdown */}
          {perDayDetails.length > 0 && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-3">Per-Day Breakdown</h2>
              {perDayDetails.map((day: any, i: number) => (
                <div key={i} className="p-3 bg-[#0e0e0e] rounded-lg mb-2">
                  <div className="text-ace-cyan font-semibold text-sm mb-2">Day {i + 1}</div>
                  <Field label="Services" value={Array.isArray(day.services) ? day.services.join(', ') : day.services} />
                  <Field label="Genre" value={day.genre} />
                  <Field label="Band Type" value={day.bandType} />
                  <Field label="Wireless Mics" value={day.micWireless} />
                  <Field label="Wired Mics" value={day.micWired} />
                  <Field label="Aux / Inputs" value={day.auxInputs} />
                  <Field label="Speeches" value={day.speeches} />
                  <Field label="Venue" value={day.venueName} />
                  <Field label="Address" value={day.venueAddress} />
                  <Field label="Room Size" value={day.roomSize} />
                  <Field label="Event Flow" value={day.notes} />
                </div>
              ))}
            </div>
          )}

          {/* Venue - ALL fields shown */}
          {isEvent && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2"><MapPin size={18} className="text-ace-cyan" /> Venue</h2>
              <Field label="Venue Name" value={quote.venueName} />
              <Field label="Address" value={quote.venueAddress} />
              <Field label="Room / Space" value={quote.roomName} />
              <Field label="Indoor / Outdoor" value={quote.indoorOutdoor} />
              <Field label="Room Size" value={quote.roomSize} />
              <Field label="Floor / Access" value={quote.floorAccess} />
              <Field label="Power Availability" value={quote.powerAvailability} />
              <Field label="Load-in Time" value={quote.loadInTime} />
            </div>
          )}

          {/* Equipment - ALL fields shown */}
          {isEvent && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2"><Mic size={18} className="text-ace-cyan" /> Equipment</h2>
              <Field label="Wireless Microphones" value={quote.micWireless} />
              <Field label="Wired Microphones" value={quote.micWired} />
              <Field label="Monitor Speakers" value={quote.monitorSpeakers} />
              <Field label="Aux / Instrument Inputs" value={quote.auxInputs} />
            </div>
          )}

          {/* Notes */}
          {isEvent && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-3">Event Flow & Special Instructions</h2>
              <p className="text-sm">{quote.additionalNotes || '—'}</p>
            </div>
          )}

          {/* Digital */}
          {quote.serviceType === 'digital' && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2"><Brain size={18} className="text-ace-purple" /> Digital Project</h2>
              <Field label="Services" value={Array.isArray(quote.digitalServices) ? quote.digitalServices.join(', ') : quote.digitalServices} />
              <Field label="Current Website" value={quote.currentWebsite} />
              <Field label="What the Business Offers" value={quote.businessOffer} />
              <Field label="Target Customers" value={quote.targetCustomers} />
              <Field label="Description" value={quote.projectDescription} />
              <Field label="Existing Site" value={quote.hasExisting} />
              <Field label="URL" value={quote.existingUrl} />
              <Field label="Timeline" value={quote.timeline} />
              <Field label="Features" value={Array.isArray(quote.features) ? quote.features.join(', ') : quote.features} />
              <Field label="Budget" value={quote.digitalBudget} />
              <Field label="Preferred Contact" value={quote.preferredContact} />
              <Field label="Best Time to Call" value={quote.bestCallTime} />
              {[
                ['Platform', quote.platform],
                ['Pages / Screens', quote.pageCount],
                ['Design Direction', quote.designDirection],
                ['Reference Sites', quote.referenceSites],
                ['Ongoing Support', quote.ongoingSupport],
              ].filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '').map(([l, v]) => (
                <Field key={l as string} label={l as string} value={v} />
              ))}
              <Field label="Notes" value={quote.digitalNotes} />
            </div>
          )}

          {/* AI Analysis - concise, quote first */}
          {quote.aiAnalysis && !quote.aiAnalysis.includes('unavailable') && (
            <details className="card">
              <summary className="cursor-pointer text-lg font-semibold flex items-center gap-2"><Brain size={18} className="text-ace-magenta" /> AI Quote Recommendation</summary>
              <pre className="text-sm text-ace-muted whitespace-pre-wrap leading-relaxed max-h-[400px] overflow-y-auto mt-3">{quote.aiAnalysis}</pre>
            </details>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="card">
            <h3 className="font-semibold mb-3 flex items-center gap-2"><Users size={16} className="text-ace-cyan" /> Contact</h3>
            <Field label="Name" value={`${quote.firstName} ${quote.lastName}`} />
            <Field label="Email" value={quote.email} />
            <Field label="Phone" value={quote.phone} />
            <Field label="Organization" value={quote.organization} />
            <Field label="How Heard" value={quote.howHeard} />
            <Field label="May Call" value={quote.mayCall} />
          </div>

          <div className="card space-y-2">
            <button onClick={handleCopyBookingLink} disabled={bookingLink.state === 'working'}
              className="w-full min-h-[44px] flex items-center gap-2 justify-center px-4 py-2.5 rounded-lg bg-ace-cyan/15 text-ace-cyan border border-ace-cyan/20 text-sm disabled:opacity-50">
              <Link2 size={16}/> {bookingLink.state === 'working' ? 'Getting link...' : bookingLink.state === 'copied' ? 'Booking link copied' : 'Copy booking link'}
            </button>
            <p className="text-ace-muted text-xs">Paste it into an email. They can pick a call time with their details filled in. The link stays the same and works until they book.</p>
            {bookingLink.state === 'manual' && bookingLink.url && (
              <input readOnly value={bookingLink.url} onFocus={e => e.currentTarget.select()} aria-label="Booking link" className="input text-xs" />
            )}
            {bookingLink.state === 'error' && <p className="text-red-400 text-xs" role="alert">{bookingLink.error}</p>}
          </div>

          <div className="card">
            <h3 className="font-semibold mb-3 flex items-center gap-2"><DollarSign size={16} className="text-green-400" /> Quote Amount</h3>
            <input type="number" value={quotedAmount} onChange={e => setQuotedAmount(e.target.value)} className="input mb-3" placeholder="0.00" />
            <textarea value={notes} onChange={e => setNotes(e.target.value)} className="input min-h-[80px] resize-y mb-3" placeholder="Internal notes..." />
            <button onClick={handleSaveNotes} disabled={saving} className="btn-primary w-full text-sm">{saving ? 'Saving...' : 'Save'}</button>
          </div>

          {id && <NdaPanel leadId={id} email={quote.email} />}
          {!isEvent && (
            <div className="card">
              <h3 className="font-semibold mb-1">Project quote email</h3>
              <p className="text-ace-muted text-xs mb-3">This is what the client reads. The amount above is optional. If you leave it empty, no price is shown.</p>
              <textarea value={scopeSummary} onChange={e => setScopeSummary(e.target.value)} className="input min-h-[80px] resize-y mb-3" placeholder="Scope summary: what we will build" />
              <textarea value={recommendation} onChange={e => setRecommendation(e.target.value)} className="input min-h-[80px] resize-y mb-3" placeholder="Recommended package or approach" />
              <textarea value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} className="input min-h-[60px] resize-y mb-3" placeholder="Payment terms (optional, shown only with an amount). Write them in your own words." />
              <textarea value={clientNotes} onChange={e => setClientNotes(e.target.value)} className="input min-h-[60px] resize-y" placeholder="Notes for the client (optional)" />
            </div>
          )}
          <div className="card space-y-2">
            <button onClick={handleSendQuoteToClient} disabled={saving || (isEvent ? !quotedAmount : !(scopeSummary.trim() || recommendation.trim()))}
              className="w-full flex items-center gap-2 justify-center px-4 py-2.5 rounded-lg bg-ace-purple/15 text-ace-purple border border-ace-purple/20 text-sm">
              <DollarSign size={16}/> Send Quote to Client
            </button>
            <button onClick={handleOpenAsDeal} disabled={saving}
              className="w-full flex items-center gap-2 justify-center px-4 py-2.5 rounded-lg bg-ace-cyan/15 text-ace-cyan border border-ace-cyan/20 text-sm disabled:opacity-50">
              <Briefcase size={16}/> {saving ? 'Opening...' : 'Open as deal'}
            </button>
            <button onClick={handleOpenAsDeal} disabled={saving}
              className="w-full flex items-center gap-2 justify-center px-4 py-2.5 rounded-lg bg-green-500/15 text-green-400 border border-green-500/20 text-sm disabled:opacity-50">
              <CheckCircle size={16}/> {saving ? 'Accepting...' : 'Accept'}
            </button>
            <button onClick={handleDecline}
              className="w-full flex items-center gap-2 justify-center px-4 py-2.5 rounded-lg bg-red-500/15 text-red-400 border border-red-500/20 text-sm">
              <XCircle size={16}/> Decline
            </button>
          </div>
          <div className="text-xs text-ace-muted space-y-1">
            <div>Submitted: {quote.createdAt && format(parseISO(quote.createdAt), 'MMM d, yyyy h:mm a')}</div>
            <div>Source: {quote.source || '—'}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

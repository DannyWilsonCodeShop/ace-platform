import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listQuotesResult } from '../utils/api';
import { listBookings } from '../utils/bookingApi';
import { openQuoteAsDeal } from '../projects/promoteQuote';
import { FileText, Clock, ChevronRight, Briefcase } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const statusBadge: Record<string, string> = {
  new: 'badge badge-new',
  reviewed: 'badge badge-reviewed',
  call_scheduled: 'badge badge-reviewed',
  quoted: 'badge badge-quoted',
  accepted: 'badge badge-accepted',
  declined: 'badge badge-declined',
  expired: 'badge badge-declined',
};

const statusLabel = (s: string) => (s === 'call_scheduled' ? 'Call scheduled' : s);
export default function Quotes() {
  const navigate = useNavigate();
  const [quotes, setQuotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [callLeads, setCallLeads] = useState<Set<string>>(new Set());
  const [opening, setOpening] = useState<string | null>(null);

  // "Open as deal": find-or-create the client, link Quote.clientId, and route
  // to the Tab-1 client workspace. Creates no Project (design §2).
  const handleOpenAsDeal = async (e: React.MouseEvent, quote: any) => {
    e.preventDefault();
    e.stopPropagation();
    setOpening(quote.id);
    try {
      const { clientId } = await openQuoteAsDeal(quote);
      navigate('/clients/' + clientId);
    } catch (err: any) {
      console.error(err);
      alert('Could not open this quote as a deal: ' + (err?.message || 'Unknown error'));
    } finally {
      setOpening(null);
    }
  };

  useEffect(() => {
    async function load() {
      try {
        const { items, warning } = await listQuotesResult();
        setQuotes(items);
        if (warning) setWarning(warning);
      } catch (err: any) {
        console.error('Failed to load quotes:', err);
        setLoadError(err?.message || 'Unknown error');
      } finally {
        setLoading(false);
      }
    }
    load();
    // Best effort: tag leads that have an upcoming booked call.
    listBookings()
      .then(b => setCallLeads(new Set(b.filter(x => x.status === 'confirmed' && x.leadId).map(x => x.leadId as string))))
      .catch(() => {});
  }, []);

  const filtered = filter === 'all' ? quotes : quotes.filter(q => q.status === filter);

  if (loading) return <div className="text-ace-muted">Loading quotes...</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Leads</h1>
        <div className="flex gap-2">
          {['all', 'new', 'reviewed', 'call_scheduled', 'quoted', 'accepted'].map(s => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                filter === s ? 'border-ace-purple text-white bg-ace-purple/10' : 'border-ace-border text-ace-muted hover:text-white'
              }`}
            >
              {s === 'call_scheduled' ? 'Call scheduled' : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <div className="card mb-4 border-red-500/40 text-red-400 text-sm" role="alert">
          Could not load leads: {loadError}. Your leads are not deleted; reload to retry.
        </div>
      )}
      {warning && (
        <div className="card mb-4 border-yellow-500/40 text-yellow-400 text-sm" role="alert">
          Some leads may be missing from this list: {warning}
        </div>
      )}
      {filtered.length === 0 && !loadError ? (
        <div className="card text-center py-12">
          <FileText size={40} className="text-ace-muted mx-auto mb-4" />
          <p className="text-ace-muted">No quotes yet.</p>
          <p className="text-ace-muted text-sm mt-1">They'll appear here when customers submit from the website.</p>
        </div>
      ) : filtered.length === 0 ? null : (
        <div className="space-y-3">
          {filtered.map(quote => (
            <Link key={quote.id} to={`/quotes/${quote.id}`} className="card block hover:border-ace-purple/30 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-semibold truncate">{quote.firstName} {quote.lastName}</h3>
                    <span className={statusBadge[quote.status || 'new']}>{statusLabel(quote.status || 'new')}</span>
                    {callLeads.has(quote.id) && <span className="text-xs px-2 py-0.5 rounded-full border border-ace-cyan/30 text-ace-cyan">Call booked</span>}
                  </div>
                  <div className="flex items-center gap-4 text-sm text-ace-muted">
                    <span>{quote.serviceType === 'digital'
                      ? [Array.isArray(quote.digitalServices) && quote.digitalServices.length ? quote.digitalServices.join(', ') : 'Digital Project', quote.organization].filter(Boolean).join(' · ')
                      : quote.eventType || 'Event'}</span>
                    {quote.createdAt && (
                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        {formatDistanceToNow(new Date(quote.createdAt), { addSuffix: true })}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => handleOpenAsDeal(e, quote)}
                    disabled={opening === quote.id}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-ace-cyan/15 text-ace-cyan border border-ace-cyan/20 hover:bg-ace-cyan/25 transition-colors disabled:opacity-50"
                  >
                    <Briefcase size={13} />
                    {opening === quote.id ? 'Opening…' : 'Open as deal'}
                  </button>
                  <ChevronRight size={18} className="text-ace-muted" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

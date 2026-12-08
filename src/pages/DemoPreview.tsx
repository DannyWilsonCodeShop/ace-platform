import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { getDemo, DemoApiError, makeImageRefresher, type Demo } from '../utils/demoApi';
import { CoverPage } from '../demo/CoverPage';
import { DemoWidget } from '../demo/DemoWidget';

export default function DemoPreview() {
  const { demoId = '' } = useParams();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const leadId = new URLSearchParams(search).get('lead') || '';
  const q = leadId ? `?lead=${encodeURIComponent(leadId)}` : '';
  const isView = pathname.replace(/\/+$/, '').endsWith('/view');
  const [demo, setDemo] = useState<Demo | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setDemo(null);
    setError('');
    getDemo(demoId)
      .then((d) => { if (alive) setDemo(d); })
      .catch((e) => {
        if (alive) setError(e instanceof DemoApiError ? e.message : 'Something went wrong. Please try again.');
      });
    return () => { alive = false; };
  }, [demoId]);

  const refresh = useMemo(() => makeImageRefresher(() => getDemo(demoId)), [demoId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ace-muted">
        <span>Preview — this is what the client sees</span>
        {leadId
          ? <Link to={`/quotes/${encodeURIComponent(leadId)}`} className="hover:text-white">Back to lead</Link>
          : <Link to="/demos" className="hover:text-white">Back to Client demos</Link>}
      </div>
      {error && <p className="text-ace-muted">{error}</p>}
      {!error && !demo && <div className="animate-pulse text-ace-muted">Loading...</div>}
      {demo && (isView ? (
        <DemoWidget demo={demo} onBack={() => navigate(`/demos/${demoId}${q}`)} onRefresh={refresh} topOffset={116} />
      ) : (
        <CoverPage demo={demo} onOpenDemo={() => navigate(`/demos/${demoId}/view${q}`)} />
      ))}
    </div>
  );
}

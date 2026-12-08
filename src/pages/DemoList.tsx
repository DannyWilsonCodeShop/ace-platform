import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { listDemos, DemoApiError, type DemoSummary } from '../utils/demoApi';

export default function DemoList() {
  const [demos, setDemos] = useState<DemoSummary[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    listDemos()
      .then((d) => { if (alive) setDemos(d); })
      .catch((e) => {
        if (alive) setError(e instanceof DemoApiError ? e.message : 'Something went wrong. Please try again.');
      });
    return () => { alive = false; };
  }, []);

  if (error) return <p className="text-ace-muted">{error}</p>;
  if (!demos) return <div className="animate-pulse text-ace-muted">Loading...</div>;
  if (demos.length === 0) return <p className="text-ace-muted">No client demos yet.</p>;
  if (demos.length === 1) return <Navigate replace to={`/demos/${demos[0].demoId}`} />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Client demos</h1>
      <ul className="grid gap-4 sm:grid-cols-2">
        {demos.map((d) => (
          <li key={d.demoId}>
            <Link
              to={`/demos/${d.demoId}`}
              className="block rounded-xl border border-ace-border bg-ace-card p-4 hover:border-ace-purple"
            >
              <p className="font-semibold">{d.title}</p>
              <p className="text-sm text-ace-muted">
                {d.viewerCount} {d.viewerCount === 1 ? 'viewer' : 'viewers'}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

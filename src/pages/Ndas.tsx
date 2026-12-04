import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { listNdas, openNdaDownload, uploadTemplate } from '../utils/ndaApi';
import { formatNdaDate, type NdaRow } from '../utils/ndaStatus';

export default function Ndas() {
  const [rows, setRows] = useState<NdaRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try { setRows((await listNdas()).items.filter((r) => r.status === 'signed')); setError(''); }
    catch (e: any) { setError(e?.message || 'Could not load the NDAs.'); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  async function handleTemplate(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!window.confirm('Replace the NDA template? New NDA emails will use this file.')) return;
    setBusy(true); setMsg(''); setError('');
    try { await uploadTemplate(file); setMsg('The NDA template was replaced.'); }
    catch (err: any) { setError(err?.message || 'Something went wrong. Please try again.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold mb-6">NDAs</h1>
      {error && <div className="card border-red-500/40 text-red-400 text-sm mb-6" role="alert">{error}</div>}
      <div className="card mb-6">
        <h2 className="text-lg font-semibold mb-3">Signed NDAs</h2>
        {rows === null && !error && <p className="text-ace-muted text-sm">Loading...</p>}
        {rows && rows.length === 0 && <p className="text-ace-muted text-sm">No signed NDAs yet.</p>}
        {rows && rows.length > 0 && (
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.ndaId} className="grid sm:grid-cols-[1.5fr_1fr_1fr_1.5fr_auto] gap-1 sm:gap-3 sm:items-center text-sm p-3 bg-[#0e0e0e] rounded-lg">
                <Link to={`/quotes/${r.leadId}`} className="font-medium hover:text-ace-cyan">{r.clientName || 'Unnamed lead'}</Link>
                <span className="text-ace-muted"><span className="sm:hidden">Sent: </span>{r.sentAt ? formatNdaDate(r.sentAt) : '—'}</span>
                <span className="text-ace-muted"><span className="sm:hidden">Signed: </span>{formatNdaDate(r.signedAt) || '—'}</span>
                <span className="text-ace-muted break-all"><span className="sm:hidden">Uploaded by: </span>{r.uploadedBy || '—'}</span>
                {r.hasFile ? (
                  <button onClick={() => openNdaDownload(r.ndaId).catch((e) => setError(e?.message || 'Could not open the file.'))}
                    className="flex items-center gap-1 text-ace-cyan hover:text-white text-xs self-start">
                    <Download size={12} /> Download
                  </button>
                ) : <span />}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="card">
        <h2 className="text-lg font-semibold mb-1">Replace NDA template</h2>
        <p className="text-ace-muted text-xs mb-3">This is the file emailed when you press Send NDA on a lead.</p>
        <input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={handleTemplate} className="block w-full text-xs" />
        <p className="text-ace-muted text-xs mt-2">PDF files only, up to 10 MB</p>
        {busy && <p className="text-ace-muted text-sm mt-3">Uploading...</p>}
        {msg && <p className="text-green-400 text-sm mt-3" role="status">{msg}</p>}
      </div>
    </div>
  );
}

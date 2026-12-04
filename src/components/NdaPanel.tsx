import { useCallback, useEffect, useState } from 'react';
import { FileSignature, Download } from 'lucide-react';
import { sendNda, listNdas, uploadPdf, openNdaDownload, type NdaKind } from '../utils/ndaApi';
import { leadNdaStatus, statusText, formatNdaDate, type NdaRow } from '../utils/ndaStatus';

const badgeClass: Record<string, string> = {
  'Not sent': 'border-[rgba(255,255,255,0.06)] text-ace-muted',
  Sent: 'border-ace-cyan/30 bg-ace-cyan/15 text-ace-cyan',
  Signed: 'border-green-500/30 bg-green-500/15 text-green-400',
};

function describe(r: NdaRow) {
  if (r.status === 'signed') {
    const who = r.source === 'client' ? 'Client\u2019s own NDA uploaded' : 'Signed copy uploaded';
    return `${who} on ${formatNdaDate(r.signedAt || r.createdAt)}${r.uploadedBy ? ` by ${r.uploadedBy}` : ''}`;
  }
  return `Emailed on ${formatNdaDate(r.sentAt || r.createdAt)}`;
}

export default function NdaPanel({ leadId, email }: { leadId: string; email?: string }) {
  const [rows, setRows] = useState<NdaRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try { setRows((await listNdas(leadId)).items); }
    catch (e: any) { setError(e?.message || 'Could not load the NDA history.'); }
  }, [leadId]);
  useEffect(() => { refresh(); }, [refresh]);

  const status = leadNdaStatus(rows);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true); setMsg(''); setError('');
    try { await fn(); setMsg(ok); await refresh(); }
    catch (e: any) { setError(e?.message || 'Something went wrong. Please try again.'); }
    finally { setBusy(false); }
  }

  const handleSend = () => {
    if (!window.confirm(`Email the NDA to ${email || 'this lead'}?`)) return;
    run(() => sendNda(leadId), 'The NDA was emailed.');
  };
  const handleFile = (kind: NdaKind, ok: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) run(() => uploadPdf(file, kind, leadId), ok);
  };
  const handleDownload = async (id: string) => {
    try { await openNdaDownload(id); } catch (e: any) { setError(e?.message || 'Could not open the file.'); }
  };

  return (
    <div className="card">
      <h3 className="font-semibold mb-3 flex items-center gap-2"><FileSignature size={16} className="text-ace-cyan" /> NDA</h3>
      <div className="mb-3">
        <span className={`inline-block text-xs px-3 py-1.5 rounded-full border ${badgeClass[status.label]}`}>{statusText(status)}</span>
      </div>
      <button onClick={handleSend} disabled={busy || !email}
        className="w-full flex items-center gap-2 justify-center px-4 py-2.5 rounded-lg bg-ace-purple/15 text-ace-purple border border-ace-purple/20 text-sm disabled:opacity-50">
        {busy ? 'Working...' : 'Send NDA'}
      </button>
      {!email && <p className="text-ace-muted text-xs mt-2">This lead has no email address.</p>}
      <div className="mt-4 space-y-3">
        <label className="block text-sm">
          <span className="text-ace-muted text-xs uppercase tracking-wide">Upload signed copy</span>
          <input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={handleFile('signed', 'The signed copy was saved.')} className="block w-full text-xs mt-1" />
        </label>
        <label className="block text-sm">
          <span className="text-ace-muted text-xs uppercase tracking-wide">Upload NDA from the client</span>
          <input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={handleFile('client', 'The client\u2019s NDA was saved.')} className="block w-full text-xs mt-1" />
        </label>
        <p className="text-ace-muted text-xs">PDF files only, up to 10 MB</p>
      </div>
      {msg && <p className="text-green-400 text-sm mt-3" role="status">{msg}</p>}
      {error && <p className="text-red-400 text-sm mt-3" role="alert">{error}</p>}
      {rows.length > 0 && (
        <ul className="mt-4 space-y-2">
          {rows.map((r) => (
            <li key={r.ndaId} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 text-xs p-2 bg-[#0e0e0e] rounded-lg">
              <span className="flex-1">{describe(r)}</span>
              {r.hasFile && (
                <button onClick={() => handleDownload(r.ndaId)} className="flex items-center gap-1 text-ace-cyan hover:text-white self-start">
                  <Download size={12} /> Download
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

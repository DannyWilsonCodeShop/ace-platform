import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: async () => ({ tokens: { accessToken: 'tok' } }),
}));
import { sendNda, uploadPdf, uploadTemplate } from './ndaApi';
const pdf = (size = 100, name = 'a.pdf', type = 'application/pdf') => ({ name, type, size }) as unknown as File;
function stubFetch(responder: (url: string, init: any) => any) {
  const fn = vi.fn(async (url: string, init: any) => {
    const r = responder(url, init);
    return { ok: r.ok !== false, status: r.status || 200, json: async () => r.body ?? {} };
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}
beforeEach(() => { vi.unstubAllGlobals(); });
describe('ndaApi', () => {
  it('sends the Bearer token and only the leadId (no email)', async () => {
    const fn = stubFetch(() => ({ body: { success: true, to: 'x@y.com' } }));
    await sendNda('lead-1');
    const [url, init] = fn.mock.calls[0];
    expect(url).toContain('/nda/admin/send');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body)).toEqual({ leadId: 'lead-1' });
  });
  it('dry run adds only dryRun', async () => {
    const fn = stubFetch(() => ({ body: { dryRun: true, to: 'x@y.com' } }));
    await sendNda('lead-1', true);
    expect(JSON.parse(fn.mock.calls[0][1].body)).toEqual({ leadId: 'lead-1', dryRun: true });
  });
  it('turns error codes into plain words', async () => {
    stubFetch(() => ({ ok: false, status: 502, body: { error: 'send_failed' } }));
    await expect(sendNda('lead-1')).rejects.toThrow(/could not be sent/);
  });
  it('rejects non-PDF files without any network call', async () => {
    const fn = stubFetch(() => ({}));
    await expect(uploadPdf(pdf(100, 'a.png', 'image/png'), 'signed', 'lead-1')).rejects.toThrow(/PDF/);
    await expect(uploadTemplate(pdf(100, 'a.docx', ''))).rejects.toThrow(/PDF/);
    expect(fn).not.toHaveBeenCalled();
  });
  it('rejects files over 10 MB without any network call', async () => {
    const fn = stubFetch(() => ({}));
    await expect(uploadPdf(pdf(10485761), 'client', 'lead-1')).rejects.toThrow(/10 MB/);
    expect(fn).not.toHaveBeenCalled();
  });
  it('uploads: upload-url, PUT with application/pdf, then confirm', async () => {
    const fn = stubFetch((url) => {
      if (url.endsWith('/upload-url')) return { body: { ndaId: 'n1', uploadUrl: 'https://s3.example/put' } };
      if (url === 'https://s3.example/put') return {};
      return { body: { success: true, ndaId: 'n1' } };
    });
    await uploadPdf(pdf(), 'signed', 'lead-1');
    expect(fn.mock.calls.map((c) => c[0].split('/').pop())).toEqual(['upload-url', 'put', 'confirm']);
    expect(JSON.parse(fn.mock.calls[0][1].body)).toEqual({ leadId: 'lead-1', kind: 'signed', size: 100 });
    expect(fn.mock.calls[1][1].method).toBe('PUT');
    expect(fn.mock.calls[1][1].headers['Content-Type']).toBe('application/pdf');
    expect(JSON.parse(fn.mock.calls[2][1].body)).toEqual({ ndaId: 'n1' });
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: async () => ({ tokens: { accessToken: 'tok' } }),
}));
import { getMyDemo, listDemos, getDemo, makeImageRefresher, DemoApiError, type Demo } from './demoApi';

function stubFetch(responder: (url: string, init: any) => any) {
  const fn = vi.fn(async (url: string, init: any) => {
    const r = responder(url, init);
    return { ok: r.ok !== false, status: r.status || 200, json: async () => r.body ?? {} };
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}
const demo = { title: 'Placeholder Demo' } as unknown as Demo;
beforeEach(() => { vi.unstubAllGlobals(); });

describe('demoApi', () => {
  it('sends the Bearer token and returns the demo', async () => {
    const fn = stubFetch(() => ({ body: { demo } }));
    expect(await getMyDemo()).toEqual(demo);
    const [url, init] = fn.mock.calls[0];
    expect(url).toContain('/demo/client/mine');
    expect(init.headers.Authorization).toBe('Bearer tok');
  });
  it('returns null from getMyDemo on 404', async () => {
    stubFetch(() => ({ ok: false, status: 404 }));
    expect(await getMyDemo()).toBeNull();
  });
  it('lists demos and encodes the id in getDemo', async () => {
    const fn = stubFetch((u) => ({ body: u.includes('list') ? { demos: [{ demoId: 'a', title: 't', viewerCount: 1 }] } : { demo } }));
    expect(await listDemos()).toHaveLength(1);
    await getDemo('a b/c');
    expect(fn.mock.calls[1][0]).toContain('/demo/admin/get?demoId=a%20b%2Fc');
  });
  it.each([
    [401, 'Your session has ended. Please sign in again.'],
    [403, "You don't have access to this demo."],
    [404, "This demo isn't available."],
    [500, 'Something went wrong. Please try again.'],
    [418, 'Something went wrong. Please try again.'],
  ])('maps status %i to a plain message', async (status, message) => {
    stubFetch(() => ({ ok: false, status }));
    const err = await getDemo('abcdef').catch((e) => e);
    expect(err).toBeInstanceOf(DemoApiError);
    expect(err.status).toBe(status);
    expect(err.message).toBe(message);
  });
  it('maps network failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('x'); }));
    const err = await listDemos().catch((e) => e);
    expect(err.message).toBe("Couldn't reach the server. Check your connection and try again.");
  });
  it('refresher reloads only once', async () => {
    const load = vi.fn(async () => demo);
    const refreshOnce = makeImageRefresher(load);
    expect(await refreshOnce()).toBe(demo);
    expect(await refreshOnce()).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
  });
});

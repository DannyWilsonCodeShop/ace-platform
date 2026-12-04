import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: async () => ({ tokens: { accessToken: 'tok' } }),
}));

import { listQuotes, listQuotesResult, getQuote } from './api';

// Record written before currentWebsite/businessOffer/targetCustomers/
// preferredContact/bestCallTime existed (the "David" lead).
const oldRecord = {
  id: 'b6e5045b-1463-4f71-be41-bad4f479466c',
  status: 'new',
  serviceType: 'digital',
  firstName: 'david',
  lastName: 'wynett',
  email: 'davidw@nextdiscovery.net',
};

function mockFetch(responder: (query: string) => any) {
  const fn = vi.fn(async (_url: string, init: any) => ({
    json: async () => responder(JSON.parse(init.body).query),
  }));
  vi.stubGlobal('fetch', fn);
  return fn;
}

const unknownField = {
  errors: [{ errorType: 'ValidationError', message: "Validation error: Field 'currentWebsite' in type 'Quote' is undefined" }],
  data: null,
};

describe('quotes without the newer fields', () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  it('listQuotes still returns old records when the schema lacks the new fields', async () => {
    const fn = mockFetch(q => q.includes('currentWebsite')
      ? unknownField
      : { data: { listQuotes: { items: [oldRecord] } } });
    const items = await listQuotes();
    expect(items).toEqual([oldRecord]);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('listQuotes returns old and new records together when the schema has the fields', async () => {
    const fresh = { ...oldRecord, id: 'n1', currentWebsite: 'https://x.test', bestCallTime: 'morning' };
    mockFetch(() => ({ data: { listQuotes: { items: [oldRecord, fresh] } } }));
    expect(await listQuotes()).toEqual([oldRecord, fresh]);
  });

  it('keeps records and reports a warning on partial errors (null items dropped)', async () => {
    mockFetch(() => ({
      data: { listQuotes: { items: [oldRecord, null] } },
      errors: [{ message: 'Cannot return null for non-nullable type' }],
    }));
    const res = await listQuotesResult();
    expect(res.items).toEqual([oldRecord]);
    expect(res.warning).toContain('non-nullable');
  });

  it('throws a visible error when the request fails outright', async () => {
    mockFetch(() => ({ data: null, errors: [{ errorType: 'Unauthorized', message: 'Not Authorized to access listQuotes' }] }));
    await expect(listQuotes()).rejects.toThrow('Not Authorized');
  });

  it('getQuote falls back to the core fields for an old record', async () => {
    mockFetch(q => q.includes('currentWebsite') ? unknownField : { data: { getQuote: oldRecord } });
    expect(await getQuote(oldRecord.id)).toEqual(oldRecord);
  });
});

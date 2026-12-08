import { describe, it, expect } from 'vitest';
import { clientRoute, CLIENT_COVER, CLIENT_VIEW } from './clientRoute';

describe('clientRoute', () => {
  it('exports the constants', () => {
    expect(CLIENT_COVER).toBe('/demo');
    expect(CLIENT_VIEW).toBe('/demo/view');
  });

  it.each([
    '/demo/view',
    '/demo/view/',
    '/demo/view?x=1',
    '/demo/view#top',
    '/demo/view/?x=1#top',
  ])('keeps %s on the view page', (p) => {
    expect(clientRoute(p)).toBe('/demo/view');
  });

  it.each([
    '',
    '/',
    '/demo',
    '/demo/',
    '/quotes',
    '/portal',
    '/demos/x',
    '/demo/view/extra',
    '/demo/view//',
    '/DEMO/VIEW',
  ])('sends %j to the cover page', (p) => {
    expect(clientRoute(p)).toBe('/demo');
  });

  it('handles non-string input', () => {
    for (const v of [undefined, null, 42, {}, []]) {
      expect(clientRoute(v as unknown as string)).toBe('/demo');
    }
  });
});

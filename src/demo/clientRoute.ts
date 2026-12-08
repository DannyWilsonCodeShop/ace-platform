export const CLIENT_COVER = '/demo' as const;
export const CLIENT_VIEW = '/demo/view' as const;

/**
 * Maps any path to the client experience route. Only '/demo/view' (ignoring
 * query string, hash and a single trailing slash) stays on the view page;
 * everything else goes to the cover page.
 */
export function clientRoute(path: string): typeof CLIENT_COVER | typeof CLIENT_VIEW {
  if (typeof path !== 'string') return CLIENT_COVER;
  let p = path.split('#')[0].split('?')[0];
  if (p.endsWith('/')) p = p.slice(0, -1);
  return p === CLIENT_VIEW ? CLIENT_VIEW : CLIENT_COVER;
}

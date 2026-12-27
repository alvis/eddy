import type { Film } from './types';

/** lists of a film whose items have ids */
type Collection =
  'clips' | 'lines' | 'pieces' | 'sources' | 'takes' | 'tracks' | 'zooms';

/**
 * makes ids that are free in one list of a film
 * @param film film the items go into
 * @param collection list the items go into
 * @param prefix word the ids begin with
 * @yields {string} ids such as `clip-4`
 */
export function* createIds(
  film: Film,
  collection: Collection,
  prefix: string,
): Generator<string, never> {
  const numbers = film[collection].map(({ id }: { id: string }) =>
    id.startsWith(`${prefix}-`) ? Number(id.slice(prefix.length + 1)) : 0,
  );

  for (let next = Math.max(0, ...numbers) + 1; ; next++) {
    yield `${prefix}-${next}`;
  }
}

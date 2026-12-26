import { layoutFilm } from '#film';

import type { Film, FilmLayout } from '#film';

const layouts = new WeakMap<Film, FilmLayout>();

/**
 * lays a film out once and remembers it, as a film never changes in place
 * @param film film to lay out
 * @returns its layout
 */
export function getLayout(film: Film): FilmLayout {
  const known = layouts.get(film);

  if (known) {
    return known;
  }

  const layout = layoutFilm(film);

  layouts.set(film, layout);

  return layout;
}

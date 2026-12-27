import { FILM_VERSION } from './types';

import type { Film, FrameRate, Track } from './types';

/** picture format of a new film */
export interface FilmFormat {
  /** width and height in pixels */
  size: Film['size'];
  /** frames per second */
  rate: FrameRate;
}

const DEFAULT_FORMAT = {
  size: { width: 1920, height: 1080 },
  rate: { num: 30, den: 1 },
} satisfies FilmFormat;

const TRACKS = [
  { id: 'zoom', kind: 'zoom', name: 'Zooms' },
  { id: 'screen-1', kind: 'screen', name: 'Screen' },
  { id: 'face', kind: 'face', name: 'Face' },
  { id: 'voice', kind: 'voice', name: 'Voice' },
  { id: 'effect-1', kind: 'effect', name: 'Effects' },
  { id: 'music-1', kind: 'music', name: 'Music' },
] satisfies Track[];

/**
 * creates an empty film with the usual layers
 * @param name title of the film
 * @param format picture size and frame rate, full HD at 30 frames by default
 * @returns film without footage
 */
export function createFilm(name: string, format?: Partial<FilmFormat>): Film {
  return {
    version: FILM_VERSION,
    name,
    ...DEFAULT_FORMAT,
    ...format,
    sources: [],
    tracks: TRACKS.map((track) => ({ ...track })),
    clips: [],
    pieces: [],
    zooms: [],
    lines: [],
    takes: [],
  };
}

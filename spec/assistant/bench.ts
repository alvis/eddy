import { applyEdits, createFilm, layoutFilm } from '#film';

import { listScriptWords, readScript } from '#speech';

import { film as talkFilm, transcript, transcripts } from '../speech/fixtures';

import type { Workbench } from '#assistant';
import type { Edit, Film } from '#film';

/** film with a recording, a screen, a song and a picture, of which only the first is shown */
export const film = applyEdits(talkFilm, [
  {
    type: 'addSource',
    source: {
      key: 'song',
      name: 'song.mp3',
      path: '/footage/song.mp3',
      kind: 'audio',
      frames: 5400,
      hasSound: true,
    },
  },
  {
    type: 'addSource',
    source: {
      key: 'photo',
      name: 'photo.jpg',
      path: '/footage/photo.jpg',
      kind: 'image',
      hasSound: false,
    },
  },
]);

/** film in which nothing happens yet */
export const emptyFilm = createFilm('Empty');

/** loudness of the recording, loud where something is said */
export const levels = Uint8Array.from({ length: 2000 }, (_, index) =>
  transcript.words.some(
    ({ start, end }) => index >= start * 100 && index <= end * 100 + 10,
  )
    ? 200
    : 20,
);

/**
 * prepares everything a tool works with
 * @param current film to work on
 * @param parts parts that differ from the usual ones
 * @returns workbench
 */
export function createBench(
  current: Film = film,
  parts: Partial<Workbench> = {},
): Workbench {
  return {
    film: current,
    transcripts,
    levels: { talk: levels },
    watch: async () => 'It looks fine.',
    ...parts,
  };
}

/**
 * reads what the film says
 * @param current film to read
 * @returns words that are shown
 */
export function read(current: Film): string {
  return listScriptWords(readScript(current, transcripts))
    .filter(({ clip }) => clip !== undefined)
    .map(({ shown }) => shown)
    .join('')
    .trim();
}

/**
 * changes the film of this test
 * @param edits changes
 * @returns changed film
 */
export function change(...edits: Edit[]): Film {
  return applyEdits(film, edits);
}

/**
 * tells how long a film is
 * @param current film to measure
 * @returns length in frames
 */
export function measure(current: Film): number {
  return layoutFilm(current).frames;
}

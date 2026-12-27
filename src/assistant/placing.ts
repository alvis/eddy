import { applyEdit, getAvailableFrames, layoutFilm, toFrames } from '#film';

import { findInFilm } from './moments';
import { ToolError } from './workbench';

import type { Edit, Film, NewPiece, Source, Track } from '#film';

import type { Moment } from './moments';
import type { Plan } from './tool';
import type { Workbench } from './workbench';

/** names of the kinds of layers that can be added */
const LAYER_NAMES = {
  screen: 'Screen',
  music: 'Music',
  effect: 'Effects',
  room: 'Room',
} satisfies Partial<Record<Track['kind'], string>>;

type AddedKind = keyof typeof LAYER_NAMES;

/** what Claude wants on a layer */
export interface LayerWish {
  kind: AddedKind;
  /** second of the source at which it begins */
  from: number;
  at: Moment;
  /** seconds it lasts, as long as the source without it */
  seconds?: number;
  looks: Partial<NewPiece>;
  title: string;
}

/** time a still picture is shown when nothing else is said, in seconds */
const STILL_SECONDS = 5;

/**
 * finds something on a layer
 * @param film film to look in
 * @param id piece as Claude names it
 * @returns piece with its place in the film
 * @throws {ToolError} when there is none
 */
export function findPiece(
  film: Film,
  id: string,
): { start: number; source: Source } {
  const placed = layoutFilm(film).pieces.find(({ piece }) => piece.id === id);

  if (!placed) {
    throw new ToolError(`There is no ${id}. Read the film again.`);
  }

  return placed;
}

/**
 * puts a source on a free layer
 * @param bench film with its transcripts
 * @param source what is shown or heard
 * @param wish what Claude wants
 * @returns edits that add it
 * @throws {ToolError} when the source has nothing at that second
 */
export function addToLayer(
  bench: Workbench,
  source: Source,
  wish: LayerWish,
): Plan {
  const { film } = bench;
  const { kind, from, seconds, looks, title } = wish;
  const { clip, at, frame: start } = findInFilm(bench, wish.at);
  const first = source.frames ? toFrames(from, film.rate) : 0;
  const available = getAvailableFrames(source) - first;
  const wanted =
    seconds ?? (source.frames === undefined ? STILL_SECONDS : Infinity);
  const length = Math.min(available, toFrames(wanted, film.rate));

  if (length <= 0) {
    throw new ToolError(`${source.id} is over before second ${from}.`);
  }

  const { edits, track } = findLayer(film, kind, {
    start,
    end: start + length,
  });

  return {
    edits: [
      ...edits,
      {
        type: 'addPiece',
        piece: {
          track,
          source: source.id,
          clip: clip.id,
          at,
          in: first,
          length,
          ...looks,
        },
      },
    ],
    title,
    frame: start,
  };
}

/**
 * finds a layer with room for something, or adds one
 * @param film film to look at
 * @param kind what the layer holds
 * @param span film frames that have to be free
 * @param span.start first frame
 * @param span.end frame after the last one
 * @returns layer, with the edit that adds it when all others are full
 */
function findLayer(
  film: Film,
  kind: AddedKind,
  span: { start: number; end: number },
): { edits: Edit[]; track: string } {
  const { pieces } = layoutFilm(film);
  const free = film.tracks.find(
    (track) =>
      track.kind === kind &&
      !track.isLocked &&
      pieces.every(
        ({ piece, start, end }) =>
          piece.track !== track.id || start >= span.end || end <= span.start,
      ),
  );

  if (free) {
    return { edits: [], track: free.id };
  }

  const count = film.tracks.filter((track) => track.kind === kind).length;
  const edit = {
    type: 'addTrack',
    track: { kind, name: `${LAYER_NAMES[kind]} ${count + 1}` },
  } as const;
  const { tracks } = applyEdit(film, edit);

  return {
    edits: [edit],
    track: tracks.find((track) => !film.tracks.includes(track))!.id,
  };
}

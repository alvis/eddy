import { findPauses, findSilences, toFrames } from '#film';

import { anchorAt } from './anchor';

import { getLayout } from './layouts';

import type { Edit, Film, Source, SourceRange } from '#film';

import type { ArrangeActions, StoreTools } from './state';

/** time a still picture is shown, in seconds */
const STILL_SECONDS = 5;

/**
 * creates the actions that fill and tighten the film
 * @param tools what the actions work with
 * @returns actions of the store
 */
export function createArrangeActions(tools: StoreTools): ArrangeActions {
  const { get, notify } = tools;

  return {
    addToFilm: (id, { track, frame = get().frame }) => {
      const { film } = get().history;
      const source = film.sources.find((candidate) => candidate.id === id)!;
      const isFace = film.tracks.some(
        (candidate) => candidate.id === track && candidate.kind === 'face',
      );
      const edits = isFace
        ? createClip(film, source, frame)
        : createPiece(film, source, { track, frame });

      if (edits.length === 0) {
        notify('Put a clip on the Face layer first. Other layers follow it.');
      }

      get().edit(edits);
    },
    cutPauses: () => {
      const { history, levels } = get();
      const edits = findCuts(history.film, levels);
      const count = edits.reduce((sum, { ranges }) => sum + ranges.length, 0);

      if (count === 0) {
        notify('There are no pauses left to cut.');
      }

      get().edit(edits, {
        label: count === 1 ? 'Cut a pause' : `Cut ${count} pauses`,
      });
    },
  };
}

/**
 * puts a source on the main lane
 * @param film film to change
 * @param source source to add
 * @param frame film position, the clip goes to the nearest cut
 * @returns edits that add it
 */
function createClip(film: Film, source: Source, frame: number): Edit[] {
  const { clips } = getLayout(film);
  const index = clips.filter(
    ({ start, end }) => frame >= (start + end) / 2,
  ).length;
  const out = source.frames ?? toFrames(STILL_SECONDS, film.rate);

  return [
    { type: 'addClips', index, clips: [{ source: source.id, in: 0, out }] },
  ];
}

/**
 * puts a source on a layer beside the main lane
 * @param film film to change
 * @param source source to add
 * @param position where it goes
 * @param position.track layer that receives it
 * @param position.frame film position it begins at
 * @returns edits that add it, none while the main lane is empty
 */
function createPiece(
  film: Film,
  source: Source,
  position: { track: string; frame: number },
): Edit[] {
  const { track, frame } = position;
  const anchor = anchorAt(film, frame);

  return anchor
    ? [
        {
          type: 'addPiece',
          piece: {
            ...anchor,
            track,
            source: source.id,
            in: 0,
            length: source.frames ?? toFrames(STILL_SECONDS, film.rate),
          },
        },
      ]
    : [];
}

/**
 * finds the pauses that the main lane still shows
 * @param film film to look at
 * @param levels loudness of its sources
 * @returns one edit for each recording that has pauses
 */
function findCuts(
  film: Film,
  levels: Record<string, Uint8Array>,
): Array<{ type: 'cutRanges'; source: string; ranges: SourceRange[] }> {
  return film.sources
    .map((source) => {
      const clips = film.clips.filter((clip) => clip.source === source.id);
      const silences = findSilences(levels[source.key] ?? []);

      return {
        type: 'cutRanges' as const,
        source: source.id,
        ranges: findPauses(source, silences, { rate: film.rate }).filter(
          (range) =>
            clips.some((clip) => range.in < clip.out && range.out > clip.in),
        ),
      };
    })
    .filter(({ ranges }) => ranges.length > 0);
}

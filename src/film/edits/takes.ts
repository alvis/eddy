import { createIds } from '../ids';
import { findTake } from '../script';

import { replaceClips } from './anchors';
import { addPiece } from './layers';

import type { Clip, Film, Piece, Take, Zoom } from '../types';

import type { EditOf } from './types';

/**
 * shows a take where its line is in the film
 * @param film film to change
 * @param edit take to use
 * @returns changed film, in which the line has only this take
 */
export function chooseTake(film: Film, edit: EditOf<'chooseTake'>): Film {
  const take = film.takes.find(({ id }) => id === edit.take);

  if (!take) {
    return film;
  }

  const clip = {
    id: createIds(film, 'clips', 'clip').next().value,
    source: take.source,
    in: take.in,
    out: take.out,
  };
  const replaced = film.clips.filter(
    (candidate) => findTake(film, candidate)?.line === take.line,
  );
  // a screen that was recorded with the old take belongs to its movements
  const screens = film.pieces.filter((piece) =>
    replaced.some(
      (old) =>
        old.id === piece.clip &&
        findTake(film, old)?.screen?.source === piece.source,
    ),
  );
  const changed =
    replaced.length > 0
      ? swapClips(
          {
            ...film,
            pieces: film.pieces.filter((piece) => !screens.includes(piece)),
          },
          { replaced, clip },
        )
      : insertClip(film, { clip, index: findPosition(film, take.line) });

  return addScreen(changed, { take, clip, old: screens.at(0) });
}

/**
 * puts one clip where several clips of the same line were
 * @param film film to change
 * @param swap what to swap
 * @param swap.replaced clips to take out, at least one
 * @param swap.clip clip that takes their place
 * @returns film in which everything on other layers keeps its place in the line
 */
function swapClips(film: Film, swap: { replaced: Clip[]; clip: Clip }): Film {
  const { replaced, clip } = swap;
  const [first] = replaced;
  const offsets = new Map<string, number>();
  let length = 0;

  for (const { id, in: start, out } of replaced) {
    offsets.set(id, length);
    length += out - start;
  }

  const pace = (clip.out - clip.in) / length;
  const follow = <T extends Piece | Zoom>(item: T): T => {
    const old = replaced.find(({ id }) => id === item.clip);

    if (!old) {
      return item;
    }

    const offset = offsets.get(old.id)! + Math.max(0, item.at - old.in);

    return {
      ...item,
      clip: clip.id,
      // the line may be said faster or slower than before
      at: Math.min(clip.in + Math.round(offset * pace), clip.out - 1),
    };
  };

  return {
    ...film,
    clips: film.clips
      .filter((old) => old === first || !replaced.includes(old))
      .map((old) => (old === first ? { ...clip, join: old.join } : old)),
    pieces: film.pieces.map(follow),
    zooms: film.zooms.map(follow),
  };
}

/**
 * puts a clip between two others
 * @param film film to change
 * @param insertion what to insert
 * @param insertion.clip clip to insert
 * @param insertion.index its position on the main lane
 * @returns changed film
 */
function insertClip(
  film: Film,
  insertion: { clip: Clip; index: number },
): Film {
  const { clip, index } = insertion;

  return replaceClips(
    film,
    film.clips
      .toSpliced(index, 0, clip)
      .map((item) => ({ origin: item.id, clip: item })),
  );
}

/**
 * finds where the script wants a line that is not in the film
 * @param film film to look at
 * @param line line to place
 * @returns position after the lines before it, or before the ones after it
 */
function findPosition(film: Film, line: string): number {
  const getOrder = (id?: string): number =>
    film.lines.findIndex((candidate) => candidate.id === id);
  const order = getOrder(line);
  const orders = film.clips.map((clip) => getOrder(findTake(film, clip)?.line));
  const before = orders.findLastIndex((other) => other >= 0 && other < order);
  const after = orders.findIndex((other) => other > order);

  return before >= 0 ? before + 1 : after >= 0 ? after : film.clips.length;
}

/**
 * shows the screen that was recorded together with a take
 * @param film film in which the clip of the take is in place
 * @param context what to show
 * @param context.take take that is shown
 * @param context.clip its clip
 * @param context.old screen of the take before, whose place it gets
 * @returns film with the screen on the lowest layer that is not locked
 */
function addScreen(
  film: Film,
  context: { take: Take; clip: Clip; old?: Piece },
): Film {
  const { take, clip, old } = context;
  const track = film.tracks.findLast(
    ({ kind, isLocked }) => kind === 'screen' && !isLocked,
  );

  if (!take.screen || !track) {
    return film;
  }

  const { source, shift } = take.screen;
  // nothing of the screen exists before its recording began
  const at = Math.max(clip.in, -shift);
  const { frames = clip.out + shift } = film.sources.find(
    ({ id }) => id === source,
  )!;
  const length = Math.min(clip.out - at, frames - at - shift);

  return length > 0
    ? addPiece(film, {
        type: 'addPiece',
        piece: {
          track: old?.track ?? track.id,
          source,
          clip: clip.id,
          at,
          in: at + shift,
          length,
          place: old?.place ?? 'bubble',
        },
      })
    : film;
}

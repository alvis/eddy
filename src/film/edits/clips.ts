import { createIds } from '../ids';

import { replaceClips } from './anchors';

import type { Clip, Film } from '../types';

import type { Remainder } from './anchors';
import type { EditOf, SourceRange } from './types';

/** shortest clip a cut leaves behind, in frames, as less only flickers */
const MIN_REMAINDER = 3;

/**
 * adds footage to the main lane
 * @param film film to change
 * @param edit clips and the position they go to, the end by default
 * @returns changed film
 */
export function addClips(film: Film, edit: EditOf<'addClips'>): Film {
  const { clips, index = film.clips.length } = edit;
  const ids = createIds(film, 'clips', 'clip');
  const added = clips.map((clip) => ({ ...clip, id: ids.next().value }));

  return replaceClips(film, [
    ...keepAll(film.clips.slice(0, index)),
    ...keepAll(added),
    ...keepAll(film.clips.slice(index)),
  ]);
}

/**
 * changes where a clip begins and ends in its source
 * @param film film to change
 * @param edit clip and its new range
 * @returns changed film
 */
export function trimClip(film: Film, edit: EditOf<'trimClip'>): Film {
  return {
    ...film,
    clips: film.clips.map((clip) =>
      clip.id === edit.clip ? { ...clip, ...edit.range } : clip,
    ),
  };
}

/**
 * cuts a clip in two
 * @param film film to change
 * @param edit clip and the source frame the second part begins with
 * @returns changed film, or the same film when the cut is at an edge
 */
export function splitClip(film: Film, edit: EditOf<'splitClip'>): Film {
  const { at } = edit;
  const ids = createIds(film, 'clips', 'clip');
  const target = film.clips.find(({ id }) => id === edit.clip);

  if (!target || at <= target.in || at >= target.out) {
    return film;
  }

  const halves = [
    { in: target.in, out: at },
    { in: at, out: target.out },
  ];

  return replaceClips(
    film,
    film.clips.flatMap((clip) =>
      clip === target ? keepRanges(clip, halves, ids) : keepAll([clip]),
    ),
  );
}

/**
 * moves a clip to another position on the main lane
 * @param film film to change
 * @param edit clip and its position after the move
 * @returns changed film
 */
export function moveClip(film: Film, edit: EditOf<'moveClip'>): Film {
  const moved = film.clips.filter(({ id }) => id === edit.clip);
  const rest = film.clips.filter(({ id }) => id !== edit.clip);

  return replaceClips(
    film,
    keepAll([
      ...rest.slice(0, edit.index),
      ...moved,
      ...rest.slice(edit.index),
    ]),
  );
}

/**
 * takes a clip out of the film
 * @param film film to change
 * @param edit clip to remove
 * @returns changed film
 */
export function removeClip(film: Film, edit: EditOf<'removeClip'>): Film {
  return replaceClips(
    film,
    keepAll(film.clips.filter(({ id }) => id !== edit.clip)),
  );
}

/**
 * takes parts of a source out wherever the main lane shows them
 * @param film film to change
 * @param edit source and its ranges to remove
 * @returns changed film
 */
export function cutRanges(film: Film, edit: EditOf<'cutRanges'>): Film {
  const ids = createIds(film, 'clips', 'clip');
  const shown = new Set(
    film.clips.filter(
      (clip) =>
        clip.source === edit.source &&
        clip.id === (edit.clip ?? clip.id) &&
        edit.ranges.some((range) => range.in < clip.out && range.out > clip.in),
    ),
  );

  // a step that changes nothing is none
  return shown.size === 0
    ? film
    : replaceClips(
        film,
        film.clips.flatMap((clip) =>
          shown.has(clip)
            ? keepRanges(clip, subtractRanges(clip, edit.ranges), ids)
            : keepAll([clip]),
        ),
      );
}

/**
 * shows a part of a source again that was cut out beside a clip
 * @param film film to change
 * @param edit clip next to it, and the source range to show
 * @returns changed film, in which parts that touch are one clip
 */
export function restoreRange(film: Film, edit: EditOf<'restoreRange'>): Film {
  const index = film.clips.findIndex(({ id }) => id === edit.clip);
  const neighbor = film.clips[index];

  if (!neighbor) {
    return film;
  }

  const isAfter = edit.range.in >= neighbor.in;
  const position = isAfter ? index + 1 : index;
  const [before, after] = [film.clips[position - 1], film.clips[position]];
  // nothing is shown twice
  const range = {
    in: isAfter ? Math.max(edit.range.in, neighbor.out) : edit.range.in,
    out: isAfter ? edit.range.out : Math.min(edit.range.out, neighbor.in),
  };
  const isTouching = {
    before: before?.source === neighbor.source && before.out === range.in,
    after:
      after?.source === neighbor.source &&
      after.in === range.out &&
      !after.join,
  };

  if (range.out <= range.in) {
    return film;
  }

  if (isTouching.before && isTouching.after) {
    return joinClips(film, before!, after!);
  }

  if (isTouching.before) {
    return trimClip(film, {
      type: 'trimClip',
      clip: before!.id,
      range: { in: before!.in, out: range.out },
    });
  }

  return isTouching.after
    ? trimClip(film, {
        type: 'trimClip',
        clip: after!.id,
        range: { in: range.in, out: after!.out },
      })
    : addClips(film, {
        type: 'addClips',
        clips: [{ source: neighbor.source, ...range }],
        index: position,
      });
}

/**
 * makes two clips and everything between them one clip
 * @param film film to change
 * @param first clip that stays
 * @param second clip after it, from the same source
 * @returns film in which whatever followed the second clip follows the first
 */
function joinClips(film: Film, first: Clip, second: Clip): Film {
  const follow = <T extends { clip: string }>(item: T): T =>
    item.clip === second.id ? { ...item, clip: first.id } : item;

  return {
    ...film,
    clips: film.clips
      .filter((clip) => clip !== second)
      .map((clip) => (clip === first ? { ...clip, out: second.out } : clip)),
    pieces: film.pieces.map(follow),
    zooms: film.zooms.map(follow),
  };
}

/**
 * sets or clears the transition before a clip
 * @param film film to change
 * @param edit clip and its transition
 * @returns changed film
 */
export function setJoin(film: Film, edit: EditOf<'setJoin'>): Film {
  return {
    ...film,
    clips: film.clips.map((clip, index) =>
      clip.id === edit.clip && index > 0 ? { ...clip, join: edit.join } : clip,
    ),
  };
}

/**
 * marks clips that a cut leaves as they are
 * @param clips clips in film order
 * @returns the same clips, each as its own origin
 */
function keepAll(clips: Clip[]): Remainder[] {
  return clips.map((clip) => ({ origin: clip.id, clip }));
}

/**
 * cuts a clip into the ranges that stay
 * @param clip clip before the cut
 * @param ranges source ranges that stay
 * @param ids generator for the ids of new clips
 * @returns clips that remain of it
 */
function keepRanges(
  clip: Clip,
  ranges: SourceRange[],
  ids: Iterator<string, never>,
): Remainder[] {
  return ranges.map((range, index) => ({
    origin: clip.id,
    // the first part stays the clip it was, with its transition
    clip:
      index === 0
        ? { ...clip, ...range }
        : { source: clip.source, ...range, id: ids.next().value },
  }));
}

/**
 * works out what is left of a clip
 * @param clip range the clip shows
 * @param removed source ranges to take out
 * @returns ranges that stay, without parts too short to see
 */
function subtractRanges(
  clip: SourceRange,
  removed: SourceRange[],
): SourceRange[] {
  const kept: SourceRange[] = [];
  let start = clip.in;

  for (const range of removed.toSorted((a, b) => a.in - b.in)) {
    kept.push({ in: start, out: Math.min(range.in, clip.out) });
    start = Math.max(start, range.out);
  }

  return [...kept, { in: start, out: clip.out }].filter(
    (range) => range.out - range.in >= MIN_REMAINDER,
  );
}

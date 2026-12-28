import { getAvailableFrames } from './layout';
import { viewZoom } from './zoom';

import type { FilmLayout, PlacedClip, PlacedPiece } from './layout';
import type { Film, Join } from './types';
import type { View } from './zoom';

/** one frame of a clip */
export interface Shot {
  placed: PlacedClip;
  /** frame of the source to show */
  sourceFrame: number;
  /** visible part when a zoom is running */
  view?: View;
}

/** transition while it runs */
export interface Passage {
  kind: Join['kind'];
  /** 0 at the first frame, close to 1 at the last */
  progress: number;
  /** clip that leaves or arrives beside the current one */
  other: Shot;
  /** whether the other clip is the one that arrives */
  isArriving: boolean;
}

/** screen shown over the face */
export interface ShownScreen {
  placed: PlacedPiece;
  sourceFrame: number;
}

/** everything visible at one frame of the film */
export interface Moment {
  shot?: Shot;
  passage?: Passage;
  /** screens from bottom to top */
  screens: ShownScreen[];
}

/**
 * works out everything that is visible at one frame of a film
 * @param film film to look at
 * @param layout layout of the same film
 * @param frame position in the film
 * @returns clip, transition and screens at that position
 */
export function viewFilm(
  film: Film,
  layout: FilmLayout,
  frame: number,
): Moment {
  const shown = film.tracks.filter(({ isHidden }) => !isHidden);
  const hasFace = shown.some(({ kind }) => kind === 'face');
  const index = layout.clips.findIndex(
    ({ start, end }) => frame >= start && frame < end,
  );
  const current = hasFace ? layout.clips[index] : undefined;

  const shoot = (placed: PlacedClip): Shot =>
    takeShot(film, layout, { placed, frame });

  return {
    shot: current && shoot(current),
    passage: current && findPassage(layout.clips, { index, frame, shoot }),
    screens: listScreens(film)
      .flatMap((track) =>
        layout.pieces.filter(({ piece }) => piece.track === track),
      )
      .filter(({ start, end }) => frame >= start && frame < end)
      .map((placed) => ({
        placed,
        sourceFrame: limitFrame(placed.piece.in + frame - placed.start, placed),
      })),
  };
}

/**
 * lists the screen layers that are visible
 * @param film film to look at
 * @returns ids of the layers from bottom to top
 */
export function listScreens(film: Film): string[] {
  return film.tracks
    .filter(({ kind, isHidden }) => kind === 'screen' && !isHidden)
    .map(({ id }) => id)
    .toReversed();
}

/**
 * finds the transition that runs at a frame
 * @param clips clips with film positions
 * @param context where to look
 * @param context.index position of the current clip
 * @param context.frame position in the film
 * @param context.shoot takes the frame of a clip
 * @returns running transition, if there is one
 */
function findPassage(
  clips: PlacedClip[],
  context: { index: number; frame: number; shoot: (clip: PlacedClip) => Shot },
): Passage | undefined {
  const { index, frame, shoot } = context;

  for (const arriving of [index, index + 1]) {
    const join = clips[arriving]?.join;

    if (join && frame >= join.start && frame < join.end) {
      const isArriving = arriving !== index;

      return {
        kind: join.kind,
        progress: (frame - join.start) / (join.end - join.start),
        other: shoot(clips[isArriving ? arriving : index - 1]!),
        isArriving,
      };
    }
  }

  return undefined;
}

/**
 * works out the frame a clip shows
 * @param film film to look at
 * @param layout layout of the same film
 * @param position what to show
 * @param position.placed clip to show
 * @param position.frame position in the film
 * @returns source frame and zoom
 */
function takeShot(
  film: Film,
  layout: FilmLayout,
  position: { placed: PlacedClip; frame: number },
): Shot {
  const { placed, frame } = position;
  const isZoomShown = film.tracks.some(
    ({ kind, isHidden }) => kind === 'zoom' && !isHidden,
  );
  const active = layout.zooms.find(
    ({ zoom, start, end }) =>
      zoom.clip === placed.clip.id && frame >= start && frame < end,
  );

  return {
    placed,
    sourceFrame: limitFrame(placed.clip.in + frame - placed.start, placed),
    view:
      active && isZoomShown
        ? viewZoom(
            { ...active.zoom, length: active.end - active.start },
            frame - active.start,
            film.rate,
          )
        : undefined,
  };
}

/**
 * keeps a source frame inside its source, which holds the first or last picture
 * @param frame frame to show
 * @param placed clip or piece that shows it
 * @param placed.source source of the frames
 * @returns frame that exists
 */
function limitFrame(frame: number, placed: Pick<PlacedClip, 'source'>): number {
  return Math.max(0, Math.min(frame, getAvailableFrames(placed.source) - 1));
}

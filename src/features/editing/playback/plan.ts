import { arrange, getPieceLevel, mixTracks, toFrames, viewFilm } from '#film';

import { crossPictures } from './looks';

import type {
  Box,
  Film,
  FilmLayout,
  Moment,
  PlacedClip,
  PlacedPiece,
  Source,
  View,
} from '#film';

import type { Look } from './looks';

/** source that plays, or is about to, with its place in the picture */
export interface Deck {
  /** clip or piece that plays */
  id: string;
  source: Source;
  sourceFrame: number;
  /** whether it moves along with the film */
  isRunning: boolean;
  /** factor for the sound, 0 when it is not heard */
  volume: number;
  /** absent when nothing of it is seen */
  picture?: DeckPicture;
}

/** how a deck is drawn */
export interface DeckPicture {
  /** face pictures move together, a screen has a box of its own */
  box: Box;
  /** position from bottom to top */
  order: number;
  look: Look;
  view?: View;
  /** whether it is one of the pictures of the main lane */
  isFace: boolean;
}

/** everything the viewer shows and plays at one moment */
export interface PlaybackPlan {
  decks: Deck[];
  /** box of the face with its position from bottom to top */
  face: { box: Box; order: number };
  /** color behind the face during a transition */
  color?: string;
}

/** time a source is opened before it is needed, in seconds */
const PREPARE_SECONDS = 2;

/** time a source already runs before it is seen, so its start never stutters */
const RUN_UP_SECONDS = 0.25;

/** decibels that make a sound ten times as strong */
const DECIBELS_PER_DECADE = 20;

/** positions of one screen and of the face that may lie on it */
const ORDERS_PER_SCREEN = 2;

/**
 * works out what the viewer needs at one moment of the film
 * @param film film to play
 * @param layout layout of the same film
 * @param frame position in the film
 * @returns sources to play with their pictures and sound
 */
export function planPlayback(
  film: Film,
  layout: FilmLayout,
  frame: number,
): PlaybackPlan {
  const moment = viewFilm(film, layout, frame);
  const levels = mixTracks(film);
  const { passage } = moment;
  const face = placeFace(film, moment);

  return {
    face,
    color: passage && crossPictures(passage.kind, passage.progress).color,
    decks: [
      ...findNear(film, layout.clips, frame).map((placed) =>
        openDeck(film, frame, {
          placed,
          id: placed.clip.id,
          first: placed.clip.in,
          volume: getVoiceVolume(film, levels),
          picture: drawFace(moment, placed, face),
        }),
      ),
      ...findNear(film, layout.pieces, frame).map((placed) =>
        openDeck(film, frame, {
          placed,
          id: placed.piece.id,
          first: placed.piece.in,
          volume: getPieceVolume(film, placed, { levels, frame }),
          picture: drawScreen(film, moment, placed),
        }),
      ),
    ],
  };
}

/**
 * converts decibels to a factor
 * @param decibels level, 0 leaves a sound as it is
 * @returns factor for the sound
 */
export function toVolume(decibels: number): number {
  return Math.exp((decibels / DECIBELS_PER_DECADE) * Math.LN10);
}

/**
 * finds everything that is needed now or soon
 * @param film film to play
 * @param placed clips or pieces with film positions
 * @param frame position in the film
 * @returns those whose source has to be open
 */
function findNear<T extends PlacedClip | PlacedPiece>(
  film: Film,
  placed: T[],
  frame: number,
): T[] {
  const ahead = toFrames(PREPARE_SECONDS, film.rate);

  return placed.filter((item) => {
    const join = 'join' in item ? item.join : undefined;
    const next = placed[placed.indexOf(item) + 1];
    const leaving = next && 'join' in next ? next.join : undefined;

    return (
      frame >= (join?.start ?? item.start) - ahead &&
      frame < Math.max(item.end, leaving?.end ?? 0)
    );
  });
}

/**
 * works out what a source does at a moment
 * @param film film to play
 * @param frame position in the film
 * @param item what plays
 * @param item.placed clip or piece with its film position
 * @param item.id id of the clip or piece
 * @param item.first source frame it begins with
 * @param item.volume factor for its sound while it is heard
 * @param item.picture how it is drawn
 * @returns deck for the viewer
 */
function openDeck(
  film: Film,
  frame: number,
  item: {
    placed: PlacedClip | PlacedPiece;
    id: string;
    first: number;
    volume: number;
    picture?: DeckPicture;
  },
): Deck {
  const { placed, id, first, volume, picture } = item;
  const { source, start, end } = placed;
  // starts a little early, but never before the source does
  const runUp = Math.min(first, toFrames(RUN_UP_SECONDS, film.rate));
  const begin = Math.min(
    start - runUp,
    'join' in placed && placed.join ? placed.join.start : start,
  );
  const position = first + Math.max(frame, begin) - start;
  const last = (source.frames ?? Infinity) - 1;

  return {
    id,
    source,
    sourceFrame: Math.min(Math.max(position, 0), last),
    isRunning: frame >= begin && position >= 0 && position < last,
    volume: source.hasSound && frame >= start && frame < end ? volume : 0,
    picture,
  };
}

/**
 * finds the box of the face, which moves when a screen makes room for it
 * @param film film to play
 * @param moment what is visible
 * @returns box with its position from bottom to top
 */
function placeFace(film: Film, moment: Moment): PlaybackPlan['face'] {
  const boxes = moment.screens.map(
    ({ placed }) => arrange(placed.piece.place ?? 'full', film.size).face,
  );
  const index = boxes.findLastIndex((box) => box !== undefined);

  return {
    box: boxes[index] ?? { x: 0, y: 0, ...film.size },
    order: index < 0 ? 0 : (index + 1) * ORDERS_PER_SCREEN,
  };
}

/**
 * draws a clip of the main lane
 * @param moment what is visible
 * @param placed clip to draw
 * @param face where the face is
 * @returns its picture, if it is visible
 */
function drawFace(
  moment: Moment,
  placed: PlacedClip,
  face: PlaybackPlan['face'],
): DeckPicture | undefined {
  const { shot, passage } = moment;
  const shown = [shot, passage?.other].find(
    (candidate) => candidate?.placed === placed,
  );

  if (!shown) {
    return undefined;
  }

  const crossing = passage && crossPictures(passage.kind, passage.progress);
  // the other picture arrives, or this one does while the other leaves
  const arriving = passage?.isArriving ? passage.other : shot;

  return {
    ...face,
    look: (shown === arriving ? crossing?.arriving : crossing?.leaving) ?? {},
    view: shown.view,
    isFace: true,
  };
}

/**
 * draws a screen
 * @param film film to play
 * @param moment what is visible
 * @param placed piece to draw
 * @returns its picture, if it is visible
 */
function drawScreen(
  film: Film,
  moment: Moment,
  placed: PlacedPiece,
): DeckPicture | undefined {
  const index = moment.screens.findIndex((shown) => shown.placed === placed);

  return index < 0
    ? undefined
    : {
        box: arrange(placed.piece.place ?? 'full', film.size).screen,
        order: index * ORDERS_PER_SCREEN + 1,
        look: {},
        isFace: false,
      };
}

/**
 * works out how loud the speech is
 * @param film film to play
 * @param levels level of each layer that is heard
 * @returns factor for the sound
 */
function getVoiceVolume(film: Film, levels: Map<string, number>): number {
  const voice = film.tracks.find(({ kind }) => kind === 'voice');
  const level = voice && levels.get(voice.id);

  return level === undefined ? 0 : toVolume(level);
}

/**
 * works out how loud a piece is at a moment
 * @param film film to play
 * @param placed piece with its film position
 * @param context moment to listen to
 * @param context.levels level of each layer that is heard
 * @param context.frame position in the film
 * @returns factor for the sound
 */
function getPieceVolume(
  film: Film,
  placed: PlacedPiece,
  context: { levels: Map<string, number>; frame: number },
): number {
  const { piece, start, end } = placed;
  const { levels, frame } = context;
  const level = getPieceLevel(film, piece, levels);

  if (level === undefined) {
    return 0;
  }

  const { fadeIn = 0, fadeOut = 0 } = piece;
  const rising = fadeIn ? (frame - start) / fadeIn : 1;
  const falling = fadeOut ? (end - frame) / fadeOut : 1;

  return toVolume(level) * Math.min(1, rising, falling);
}

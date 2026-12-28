import type {
  Clip,
  Join,
  Line,
  Piece,
  Source,
  Take,
  Track,
  Zoom,
} from '../types';

/** range of source frames, `out` is the first frame after it */
export interface SourceRange {
  in: number;
  out: number;
}

/** clip before it has an id */
export type NewClip = Omit<Clip, 'id'>;

/** piece before it has an id */
export type NewPiece = Omit<Piece, 'id'>;

/** zoom before it has an id */
export type NewZoom = Omit<Zoom, 'id'>;

/** layer before it has an id */
export type NewTrack = Omit<Track, 'id'>;

/** line before it has an id */
export type NewLine = Omit<Line, 'id'>;

/** take before it has an id */
export type NewTake = Omit<Take, 'id'>;

/** every change that can be made to a film, by hand or by the assistant */
export type Edit =
  | { type: 'rename'; name: string }
  | { type: 'addSource'; source: Omit<Source, 'id'> }
  | { type: 'addClips'; clips: NewClip[]; index?: number }
  | { type: 'trimClip'; clip: string; range: SourceRange }
  | { type: 'splitClip'; clip: string; at: number }
  | { type: 'moveClip'; clip: string; index: number }
  | { type: 'removeClip'; clip: string }
  | {
      type: 'cutRanges';
      source: string;
      ranges: SourceRange[];
      /** the only clip to cut, all clips of the source without it */
      clip?: string;
    }
  | { type: 'restoreRange'; clip: string; range: SourceRange }
  | { type: 'setJoin'; clip: string; join?: Join }
  | { type: 'addPiece'; piece: NewPiece }
  | { type: 'changePiece'; piece: string; change: Partial<NewPiece> }
  | { type: 'removePiece'; piece: string }
  | { type: 'addZoom'; zoom: NewZoom }
  | { type: 'changeZoom'; zoom: string; change: Partial<NewZoom> }
  | { type: 'removeZoom'; zoom: string }
  | { type: 'addTrack'; track: NewTrack }
  | {
      type: 'changeTrack';
      track: string;
      change: Partial<Omit<NewTrack, 'kind'>>;
    }
  | { type: 'removeTrack'; track: string }
  | { type: 'setLanguage'; language?: string }
  | { type: 'addLines'; lines: NewLine[]; index?: number }
  | { type: 'changeLine'; line: string; change: Partial<NewLine> }
  | { type: 'moveLine'; line: string; index: number }
  | { type: 'removeLine'; line: string }
  | { type: 'addTake'; take: NewTake }
  | { type: 'removeTake'; take: string }
  | { type: 'chooseTake'; take: string };

/** edit of one type */
export type EditOf<T extends Edit['type']> = Extract<Edit, { type: T }>;

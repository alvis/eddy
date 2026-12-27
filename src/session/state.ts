import type { StoreApi } from 'zustand/vanilla';

import type { StudioBridge } from '#bridge';
import type { Edit, Film, History, SourceRange, Span, Step } from '#film';

/** thing in the timeline that the bench shows */
export interface Selection {
  /** a join is named by the clip it leads into */
  kind: 'clip' | 'join' | 'piece' | 'track' | 'zoom';
  id: string;
}

/** screen of the window, each for one part of the work */
export type Workspace = 'edit' | 'record' | 'review' | 'versions' | 'write';

/** export that runs or has ended */
export type ExportState =
  | { status: 'running'; share: number }
  | { status: 'done'; path: string }
  | { status: 'failed'; reason: string };

/** film that is open, and how the window looks at it */
export interface SessionState {
  /** calls to the desktop side */
  bridge: StudioBridge;
  /** folder of the film */
  id: string;
  history: History;
  /** film while something is dragged, before it becomes a step */
  draft?: { film: Film; edits: Edit[] };
  workspace: Workspace;
  /** line of the script that the person works on */
  line?: string;
  /** position of the playhead */
  frame: number;
  isPlaying: boolean;
  /** where playing stops, the end of the film when it is not set */
  stopAt?: number;
  selection?: Selection;
  /** pixels for one second of the timeline */
  scale: number;
  /** last thing the person has to know */
  notice?: string;
  /** share of each preview that is made, 1 when it can be played */
  previews: Record<string, number>;
  /** loudness of each source, by fingerprint */
  levels: Record<string, Uint8Array>;
  /** files that are being read */
  importing: string[];
  exporting?: ExportState;
}

/** changes of the film */
export interface HistoryActions {
  /** changes the film as one step, made by the person unless told otherwise */
  edit: (edits: Edit[], step?: Partial<Pick<Step, 'author' | 'label'>>) => void;
  /** shows a change without making it yet */
  tryEdits: (edits: Edit[]) => void;
  /** makes the change that is shown, or drops it */
  finishDraft: (isKept: boolean) => void;
  undo: () => void;
  redo: () => void;
}

/** ways to look at the film */
export interface ViewActions {
  /** opens a screen, for one line when the work is about it */
  openWorkspace: (workspace: Workspace, line?: string) => void;
  /** moves the playhead */
  seek: (frame: number) => void;
  setPlaying: (isPlaying: boolean) => void;
  /** plays a part of the film, until it ends or the person stops it */
  playSpan: (span: Span) => Promise<void>;
  select: (selection?: Selection) => void;
  /** tells the person what went wrong */
  notify: (reason: unknown) => void;
  setScale: (scale: number) => void;
  dismissNotice: () => void;
}

/** ways to bring files in */
export interface FootageActions {
  /** makes every source playable and follows how far that is, until stopped */
  connect: () => () => void;
  /** lets the person choose files and imports them */
  chooseFootage: () => Promise<void>;
  importFiles: (paths: string[]) => Promise<void>;
}

/** files that were just recorded */
export interface Recorded {
  path: string;
  /** what the screen showed meanwhile */
  screen?: string;
  /** line that was said, absent when somebody spoke freely */
  line?: string;
}

/** recording that is part of the film's footage */
export interface SavedTake extends SourceRange {
  /** id of its source */
  source: string;
  /** id of the take, absent without a line */
  take?: string;
}

/** ways to use what was recorded */
export interface TakeActions {
  /** adds a recording to the footage, without the silence around the words */
  saveTake: (recorded: Recorded) => Promise<SavedTake>;
  /** puts a recording in the film, where the script wants its line */
  keepTake: (saved: SavedTake) => void;
}

/** ways to fill and to tighten the film */
export interface ArrangeActions {
  /** puts a source on a layer, at the playhead unless told otherwise */
  addToFilm: (source: string, place: { track: string; frame?: number }) => void;
  /** takes the silent parts of every recording out */
  cutPauses: () => void;
}

/** ways to get the finished film */
export interface ExportActions {
  exportFilm: () => Promise<void>;
  cancelExport: () => Promise<void>;
  closeExport: () => void;
}

/** what can be done with an open film */
export type SessionActions = ArrangeActions &
  ExportActions &
  FootageActions &
  HistoryActions &
  TakeActions &
  ViewActions;

/** store of an open film */
export type SessionStore = StoreApi<SessionActions & SessionState>;

/** what the actions work with */
export interface StoreTools {
  get: SessionStore['getState'];
  set: SessionStore['setState'];
  subscribe: SessionStore['subscribe'];
  bridge: StudioBridge;
  /** tells the person what went wrong */
  notify: (reason: unknown) => void;
}

/**
 * finds the film as it looks now
 * @param state state of the store
 * @returns film with the change that is being dragged
 */
export function selectFilm(
  state: Pick<SessionState, 'draft' | 'history'>,
): Film {
  return state.draft?.film ?? state.history.film;
}

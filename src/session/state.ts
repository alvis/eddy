import type { StoreApi } from 'zustand/vanilla';

import type { Permission, Preferences, Talk } from '#assistant';
import type { Account, Service, Spending, StudioBridge } from '#bridge';
import type { Edit, Film, History, SourceRange, Span, Step } from '#film';
import type { Transcripts } from '#speech';

/** thing in the timeline that the bench shows */
export interface Selection {
  /** a join is named by the clip it leads into */
  kind: 'clip' | 'join' | 'piece' | 'track' | 'zoom';
  id: string;
}

/** word of the script, which is found again after the film has changed */
export interface WordKey {
  source: string;
  /** position in the transcript of the source */
  index: number;
  /** clip that showed it, as a film may show a word twice */
  clip?: string;
}

/** words that are marked, from the first one touched to the last one */
export interface Marking {
  anchor: WordKey;
  focus: WordKey;
}

/** part of the film that a question to Eddy is about */
export interface Topic {
  /** name the person sees, such as `Line 4` */
  label: string;
  /** what Eddy needs to find it */
  detail: string;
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
  /** what is said and seen in the sources, by fingerprint */
  transcripts: Transcripts;
  /** share of each source that is listened to, while that goes on */
  listening: Record<string, number>;
  /** share of the model for the time of words that is loaded, while that goes on */
  wordModel?: number;
  /** words of the script that are marked */
  marking?: Marking;
  accounts: Account[];
  /** what the services cost in this month, once it is known */
  spending?: Spending;
  /** conversation with Eddy about this film */
  talk: Talk;
  /** what Eddy is writing, absent while nobody waits for an answer */
  thought?: string;
  preferences: Preferences;
  /** suggestion that is shown as if it was accepted */
  preview?: string;
  /** suggestion the person looks at */
  suggestion?: string;
  /** whether Eddy sits beside the film */
  isAssistantOpen: boolean;
}

/** changes of the film */
export interface HistoryActions {
  /** changes the film as one step, made by the person unless told otherwise */
  edit: (
    edits: Edit[],
    step?: Partial<Pick<Step, 'author' | 'label' | 'suggestion'>>,
  ) => void;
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
  /** marks words of the script, none without a marking */
  mark: (marking?: Marking) => void;
  dismissNotice: () => void;
}

/** way to bring the film to life */
export interface ConnectionActions {
  /** prepares every source, finds what was saved and follows the news, until stopped */
  connect: () => () => void;
}

/** ways to bring files in */
export interface FootageActions {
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

/** ways to know what is said and seen */
export interface ListeningActions {
  /** lets Astra write down what is said and seen in a source */
  listen: (source: string) => Promise<void>;
  stopListening: (key: string) => Promise<void>;
}

/** ways to use the services with the keys of the person */
export interface AccountActions {
  /**
   * checks a key and keeps it
   * @throws {Error} when the service does not accept it
   */
  connectAccount: (service: Service, key: string) => Promise<void>;
  disconnectAccount: (service: Service) => Promise<void>;
}

/** ways to work with Eddy */
export interface AssistantActions {
  /** asks Eddy, about a part of the film when there is one */
  ask: (text: string, topic?: Topic) => Promise<void>;
  stopThinking: () => Promise<void>;
  /** forgets the conversation, the film stays as it is */
  startNewTalk: () => Promise<void>;
  setPermission: (tool: string, permission: Permission) => Promise<void>;
  setAssistantOpen: (isOpen: boolean) => void;
}

/** ways to decide about what Eddy suggests */
export interface SuggestionActions {
  /** shows where a suggestion belongs, in the film and in the conversation */
  openSuggestion: (id: string) => void;
  acceptSuggestion: (id: string) => void;
  declineSuggestion: (id: string) => void;
  /** lets a declined suggestion wait again */
  reopenSuggestion: (id: string) => void;
  /** plays the film around a suggestion as if it was accepted */
  playSuggestion: (id: string) => Promise<void>;
}

/** ways to fill and to tighten the film */
export interface ArrangeActions {
  /** puts a source or a part of it on a layer, at the playhead unless told otherwise */
  addToFilm: (
    source: string,
    place: { track: string; frame?: number; range?: SourceRange },
  ) => void;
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
export type SessionActions = AccountActions &
  ArrangeActions &
  AssistantActions &
  ConnectionActions &
  ExportActions &
  FootageActions &
  HistoryActions &
  ListeningActions &
  SuggestionActions &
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
  /** changes the conversation and saves it */
  keepTalk: (talk: Talk) => void;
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

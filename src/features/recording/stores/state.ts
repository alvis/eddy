import type { StoreApi } from 'zustand/vanilla';

import type { ScreenChoice } from '#bridge';
import type { SavedTake } from '#session';

import type { Devices, Loudness, SoundVerdict } from '../capture';

import type { Remembered, Settings } from './settings';

/**
 * what happens now: the film leads in, numbers count down, somebody reads,
 * files are saved, and the take waits for a decision or plays in the film
 */
export type Phase =
  'count' | 'idle' | 'lead' | 'read' | 'replay' | 'review' | 'save';

/** screen that is recorded together with the face */
export interface RecordedScreen {
  name: string;
  /** what it shows, absent while it is being opened */
  stream?: MediaStream;
}

/** recording desk as the window shows it */
export interface RecordingState extends Remembered {
  devices: Devices;
  /** what camera and microphone send */
  stream?: MediaStream;
  screen?: RecordedScreen;
  /** screens to choose from, while the person is asked */
  screens?: ScreenChoice[];
  /** line whose words are being changed */
  editing?: string;
  /** window of its own for the text */
  popup?: Window;
  /** why nothing can be recorded */
  problem?: string;
  phase: Phase;
  /** seconds until the recording starts */
  count: number;
  /** length of the recording so far */
  seconds: number;
  /** word that is said now, counted from the start of the text */
  position: number;
  /** loudness of the last seconds, from the oldest to the newest */
  moments: Loudness[];
  verdict: SoundVerdict;
  /** why the text only follows the pace, empty while words are understood */
  deafness?: string;
  /** recording that waits for a decision */
  saved?: SavedTake;
  /** what to know about it */
  remarks: string[];
}

/** ways to set the desk up */
export interface DeskActions {
  /** opens the devices and follows them, until stopped */
  connect: () => () => void;
  /** opens camera and microphone once more */
  open: () => Promise<void>;
  /** puts a line on the prompter */
  chooseLine: (line: string) => Promise<void>;
  /** opens a line for changes, or closes it */
  editLine: (line?: string) => void;
  /** gives the text a window of its own */
  setApart: (isApart: boolean) => void;
  changeSettings: (change: Partial<Settings>) => void;
  /** gives the current settings a name, and replaces those with the same name */
  saveSetup: (name: string) => void;
  /** asks which screen is recorded too */
  offerScreens: () => Promise<void>;
  /** records a screen too, nothing to stop that */
  recordScreen: (choice?: ScreenChoice) => Promise<void>;
}

/** ways to record */
export interface ReadingActions {
  start: () => Promise<void>;
  /** ends the recording and saves it */
  stop: () => Promise<void>;
  /** does the next obvious thing: start, skip the wait, stop, or once more */
  press: () => Promise<void>;
  /** leaves what runs, without losing a recording */
  cancel: () => Promise<void>;
  /** puts the recording in the film and goes on to the next line */
  keep: () => Promise<void>;
  /** plays the recording between the lines around it */
  replay: () => Promise<void>;
  /** moves the text by hand */
  move: (words: number) => void;
}

/** everything the desk can do */
export type RecordingActions = DeskActions & ReadingActions;

/** store of the recording desk */
export type RecordingStore = StoreApi<RecordingActions & RecordingState>;

/**
 * tells whether a screen was chosen that cannot be recorded yet
 * @param state state of the desk
 * @returns whether it is still being opened
 */
export function isScreenLate(state: Pick<RecordingState, 'screen'>): boolean {
  const { screen } = state;

  return screen !== undefined && !screen.stream;
}

import type { Film, FrameRate, Source } from '#film';

/** source before a film gives it an id */
export type Footage = Omit<Source, 'id'>;

/** film as the start screen lists it */
export interface FilmSummary {
  /** name of its folder */
  id: string;
  name: string;
  /** length in seconds */
  seconds: number;
  /** time of the last change in milliseconds */
  changedAt: number;
  /** fingerprint of the first clip, whose picture stands for the film */
  cover?: string;
}

/** film with the folder it is saved in */
export interface OpenedFilm {
  id: string;
  film: Film;
}

/** what a recording is called and what it holds */
export interface NewRecording {
  /** name of the file, without its end */
  name: string;
  kind: 'audio' | 'video';
}

/** screen or window that can be recorded */
export interface ScreenChoice {
  id: string;
  name: string;
}

/** what helps to understand somebody who reads a script */
export interface ListeningHints {
  /** language that is spoken, found from the voice when it is not set */
  language?: string;
  /** text that is read */
  script: string;
}

/** news from the desktop side while something takes time */
export interface StudioEvents {
  /** everything that was understood since listening began */
  heard: { text: string };
  previewProgress: { key: string; share: number };
  exportProgress: { share: number };
}

/** everything the window asks the desktop side to do */
export interface StudioApi {
  listFilms: () => Promise<FilmSummary[]>;
  createFilm: (name: string) => Promise<OpenedFilm>;
  openFilm: (id: string) => Promise<OpenedFilm>;
  saveFilm: (id: string, film: Film) => Promise<void>;
  /** lets the person pick files, none when they change their mind */
  chooseFootage: () => Promise<string[]>;
  readFootage: (path: string, rate: FrameRate) => Promise<Footage>;
  /** makes the files the viewer plays, at once when they exist */
  preparePreview: (footage: Footage, rate: FrameRate) => Promise<void>;
  /** exports to the folder of the film and returns the finished file */
  exportFilm: (id: string, film: Film) => Promise<string>;
  cancelExport: () => Promise<void>;
  /** asks the person to allow a device, where the system wants that */
  allowDevice: (device: 'camera' | 'microphone') => Promise<boolean>;
  /** lists screens and windows, without those of this app */
  listScreens: () => Promise<ScreenChoice[]>;
  /** decides what the next recording of a screen shows */
  chooseScreen: (id: string) => Promise<void>;
  /** opens a file in the folder of the film and returns its id */
  startRecording: (film: string, recording: NewRecording) => Promise<string>;
  /** adds the next part, which is on the disk when the promise is kept */
  writeRecording: (id: string, part: Uint8Array) => Promise<void>;
  /** turns the parts into a file every editor reads and returns its path */
  finishRecording: (id: string) => Promise<string>;
  /** finishes what was cut off by a crash and returns the files */
  rescueRecordings: (film: string) => Promise<string[]>;
  /** begins to turn speech into words, and fails without an account for it */
  startListening: (hints: ListeningHints) => Promise<void>;
  /** hands over the next sound, one channel with 24000 samples of 16 bits a second */
  sendSound: (part: Uint8Array) => Promise<void>;
  stopListening: () => Promise<void>;
  /** shows a file in its folder */
  showFile: (path: string) => Promise<void>;
}

/** api as the window sees it */
export interface StudioBridge extends StudioApi {
  /** tells where a dropped file lies on the disk */
  getDroppedPath: (file: File) => string;
  /** listens to news and returns the way to stop */
  subscribe: <Name extends keyof StudioEvents>(
    name: Name,
    listener: (event: StudioEvents[Name]) => void,
  ) => () => void;
}

import type { Preferences, Talk, Thought, ThoughtRequest } from '#assistant';
import type { Film, FrameRate, Source } from '#film';
import type { Transcript } from '#speech';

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

/** company whose models Eddy uses, paid with a key of the person */
export type Service = 'claude' | 'openai';

/** whether a service can be used */
export interface Account {
  service: Service;
  isConnected: boolean;
}

/** what the services cost in this month, in dollars */
export interface Spending {
  dollars: number;
  /** most that may be spent */
  limit: number;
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
  transcribeProgress: { key: string; share: number };
  /** download of the model that finds the time of each word */
  wordModelProgress: { share: number };
  /** next words of the answer that Claude writes */
  thoughtText: { text: string };
  spending: Spending;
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
  listAccounts: () => Promise<Account[]>;
  /** checks a key with its service and keeps it on this computer */
  connectAccount: (service: Service, key: string) => Promise<void>;
  disconnectAccount: (service: Service) => Promise<void>;
  readSpending: () => Promise<Spending>;
  /** finds what was written down for a source before */
  openTranscript: (key: string) => Promise<Transcript | undefined>;
  /** writes down what is said and seen, goes on where it was stopped */
  transcribe: (
    footage: Footage,
    options: { rate: FrameRate; script: string },
  ) => Promise<Transcript>;
  cancelTranscribe: (key: string) => Promise<void>;
  /** asks a model that sees and hears about a part of a source, in seconds */
  askAboutFootage: (
    footage: Footage,
    request: { question: string; start: number; end: number },
  ) => Promise<string>;
  /** asks Claude for the next step of a conversation */
  think: (request: ThoughtRequest) => Promise<Thought>;
  cancelThink: () => Promise<void>;
  /** finds the conversation about a film */
  openTalk: (film: string) => Promise<Talk | undefined>;
  saveTalk: (film: string, talk: Talk) => Promise<void>;
  /** finds what the person decided for every film */
  readPreferences: () => Promise<Preferences>;
  savePreferences: (preferences: Preferences) => Promise<void>;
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

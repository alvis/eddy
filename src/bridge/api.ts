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

/** news from the desktop side while something takes time */
export interface StudioEvents {
  transcribeProgress: { key: string; share: number };
  /** download of the model that finds the time of each word */
  wordModelProgress: { share: number };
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

import { join } from 'node:path';

import { makePreview, readFootage } from '#media';

import { createAssistant } from './assistant';
import { createExporter } from './exporter';
import { createFootageReader } from './footage-reader';
import { FilmLibrary } from './library';
import { RecordingDesk } from './recordings';
import { SpeechService } from './speech';
import { SpendingBook } from './spending';

import type { StudioApi, StudioEvents } from '#bridge';
import type { WordModel } from '#listening';

import type { Accounts } from './accounts';
import type { Config } from './config';
import type { Wallet } from './paid-call';

/** folder beside the film for what is recorded in the app */
const RECORDINGS = 'Recordings';

/** calls that only the system can answer */
type SystemCalls = Pick<
  StudioApi,
  'allowDevice' | 'chooseFootage' | 'chooseScreen' | 'listScreens' | 'showFile'
>;

/** what the desktop side needs from the computer */
export interface StudioParams {
  config: Config;
  /** folder the app keeps its own files in */
  directory: string;
  /** folder for preview files */
  previews: string;
  /** hears where words begin and end */
  wordModel: Pick<WordModel, 'hear' | 'prepare'>;
  /** keys of the services */
  accounts: Accounts;
  platform: NodeJS.Platform;
  system: SystemCalls;
  /** sends news to the window */
  announce: <Name extends keyof StudioEvents>(
    name: Name,
    event: StudioEvents[Name],
  ) => void;
}

/**
 * builds everything the window can ask for
 * @param params what the desktop side needs from the computer
 * @returns calls of the window
 */
export function createStudio(params: StudioParams): StudioApi {
  const { config, directory, previews, accounts, system, announce } = params;
  const { ffmpeg, ffprobe } = config.tools;
  const library = new FilmLibrary({ directory: config.files.films });
  const recordings = new RecordingDesk({ ffmpeg });
  const spending = new SpendingBook({
    path: join(directory, 'spending.json'),
    limit: config.spending.monthly,
    onChange: (sum) => {
      announce('spending', sum);
    },
  });

  return {
    ...system,
    listFilms: async () => library.list(),
    createFilm: async (name) => library.create(name),
    openFilm: async (id) => library.open(id),
    saveFilm: async (id, film) => library.save(id, film),
    readFootage: async (path, rate) => readFootage(path, { ffprobe, rate }),
    preparePreview: async (footage, rate) =>
      makePreview(footage, {
        ffmpeg,
        directory: previews,
        rate,
        onProgress: (share) => {
          announce('previewProgress', { key: footage.key, share });
        },
      }),
    ...createExporter({ ...params, library }),
    startRecording: async (film, recording) =>
      recordings.start(library.getPath(film, RECORDINGS), recording),
    writeRecording: async (id, part) => recordings.write(id, part),
    finishRecording: async (id) => recordings.finish(id),
    rescueRecordings: async (film) =>
      recordings.rescue(library.getPath(film, RECORDINGS)),
    listAccounts: async () => accounts.list(),
    connectAccount: async (service, key) => accounts.connect(service, key),
    disconnectAccount: async (service) => accounts.disconnect(service),
    readSpending: async () => spending.read(),
    ...createFootageReader({ ...params, spending }),
    ...createAssistant({ ...params, spending, library }),
    ...createSpeechCalls({ ...params, spending }),
  };
}

/**
 * builds the calls that turn speech into words
 * @param params what the desktop side needs, with what was spent so far
 * @returns calls of the window
 */
function createSpeechCalls(
  params: Pick<StudioParams, 'announce' | 'config'> & Wallet,
): Pick<StudioApi, 'sendSound' | 'startListening' | 'stopListening'> {
  const { config, accounts, spending, announce } = params;
  const speech = new SpeechService({
    model: config.models.prompter,
    wallet: { accounts, spending },
    onHeard: (text) => {
      announce('heard', { text });
    },
  });

  return {
    startListening: async (hints) => speech.start(hints),
    sendSound: async (part) => {
      speech.send(part);
    },
    stopListening: async () => speech.stop(),
  };
}

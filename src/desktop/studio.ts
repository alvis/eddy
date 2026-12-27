import { makePreview, readFootage } from '#media';
import { exportFilm } from '#render';

import { getEncoderArgs } from './config';
import { FilmLibrary } from './library';
import { RecordingDesk } from './recordings';
import { SpeechService } from './speech';

import type { StudioApi, StudioEvents } from '#bridge';

import type { Config } from './config';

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
  /** folder for preview files */
  previews: string;
  platform: NodeJS.Platform;
  system: SystemCalls;
  /** finds the key of the OpenAI account */
  getKey: () => Promise<string>;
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
  const { config, previews, platform, system, announce } = params;
  const { ffmpeg, ffprobe } = config.tools;
  const library = new FilmLibrary({ directory: config.files.films });
  const recordings = new RecordingDesk({ ffmpeg });
  let running = new AbortController();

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
    exportFilm: async (id, film) => {
      const target = library.getExportPath(id, film.name);

      running = new AbortController();
      await exportFilm(film, target, {
        ffmpeg,
        encoder: getEncoderArgs(config.export.encoder, platform),
        loudness: config.export.loudness,
        parallel: config.export.parallel,
        signal: running.signal,
        onProgress: (share) => {
          announce('exportProgress', { share });
        },
      });

      return target;
    },
    cancelExport: async () => {
      running.abort();
    },
    startRecording: async (film, recording) =>
      recordings.start(library.getPath(film, RECORDINGS), recording),
    writeRecording: async (id, part) => recordings.write(id, part),
    finishRecording: async (id) => recordings.finish(id),
    rescueRecordings: async (film) =>
      recordings.rescue(library.getPath(film, RECORDINGS)),
    ...createSpeechCalls(params),
  };
}

/**
 * builds the calls that turn speech into words
 * @param params what the desktop side needs from the computer
 * @returns calls of the window
 */
function createSpeechCalls(
  params: StudioParams,
): Pick<StudioApi, 'sendSound' | 'startListening' | 'stopListening'> {
  const { config, getKey, announce } = params;
  const speech = new SpeechService({
    model: config.models.prompter,
    getKey,
    onHeard: (text) => {
      announce('heard', { text });
    },
  });

  return {
    startListening: async (hints) => speech.start(hints),
    sendSound: async (part) => {
      speech.send(part);
    },
    stopListening: async () => {
      speech.stop();
    },
  };
}

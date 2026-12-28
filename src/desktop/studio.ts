import { makePreview, readFootage } from '#media';
import { exportFilm } from '#render';

import { getEncoderArgs } from './config';
import { FilmLibrary } from './library';

import type { StudioApi, StudioEvents } from '#bridge';

import type { Config } from './config';

/** what the desktop side needs from the computer */
export interface StudioParams {
  config: Config;
  /** folder for preview files */
  previews: string;
  platform: NodeJS.Platform;
  chooseFootage: StudioApi['chooseFootage'];
  showFile: StudioApi['showFile'];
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
  const { config, previews, platform, announce } = params;
  const { ffmpeg, ffprobe } = config.tools;
  const library = new FilmLibrary({ directory: config.files.films });
  let running = new AbortController();

  return {
    listFilms: async () => library.list(),
    createFilm: async (name) => library.create(name),
    openFilm: async (id) => library.open(id),
    saveFilm: async (id, film) => library.save(id, film),
    chooseFootage: params.chooseFootage,
    showFile: params.showFile,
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
  };
}

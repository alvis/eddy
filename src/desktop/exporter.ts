import { exportFilm } from '#render';

import { getEncoderArgs } from './config';

import type { StudioApi } from '#bridge';

import type { FilmLibrary } from './library';
import type { StudioParams } from './studio';

/**
 * creates the calls that make the finished film
 * @param params what they need from the computer
 * @returns calls of the window
 */
export function createExporter(
  params: Pick<StudioParams, 'announce' | 'config' | 'platform'> & {
    library: FilmLibrary;
  },
): Pick<StudioApi, 'cancelExport' | 'exportFilm'> {
  const { config, library, platform, announce } = params;
  let running = new AbortController();

  return {
    exportFilm: async (id, film) => {
      const target = library.getExportPath(id, film.name);

      running = new AbortController();
      await exportFilm(film, target, {
        ffmpeg: config.tools.ffmpeg,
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

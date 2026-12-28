import { join } from 'node:path';

import { preferencesSchema, talkSchema } from '#assistant';
import { think } from '#services';

import { readJson, writeJson } from './json-file';
import { payFor } from './paid-call';

import type { StudioApi } from '#bridge';

import type { FilmLibrary } from './library';
import type { Wallet } from './paid-call';
import type { StudioParams } from './studio';

/** file in the folder of a film that holds the conversation about it */
const TALK_FILE = 'talk.json';

/** file that holds what the person decided for every film */
const PREFERENCES_FILE = 'preferences.json';

/**
 * creates the calls that Eddy needs, which itself works in the window
 * @param params what they need from the computer
 * @returns calls of the window
 */
export function createAssistant(
  params: Pick<StudioParams, 'announce' | 'config' | 'directory'> &
    Wallet & { library: FilmLibrary },
): Pick<
  StudioApi,
  | 'cancelThink'
  | 'openTalk'
  | 'readPreferences'
  | 'savePreferences'
  | 'saveTalk'
  | 'think'
> {
  const { config, directory, library, announce } = params;
  const preferences = join(directory, PREFERENCES_FILE);
  let running = new AbortController();

  return {
    think: async (request) => {
      running = new AbortController();

      const { signal } = running;
      const { thought } = await payFor('claude', params, async (key) =>
        think(request, {
          key,
          signal,
          model: config.models.eddy,
          effort: config.models.effort,
          onText: (text) => {
            announce('thoughtText', { text });
          },
        }),
      );

      return thought;
    },
    cancelThink: async () => {
      running.abort();
    },
    openTalk: async (film) =>
      readJson(library.getPath(film, TALK_FILE), (value) =>
        talkSchema.parse(value),
      ),
    saveTalk: async (film, talk) =>
      writeJson(library.getPath(film, TALK_FILE), talk),
    readPreferences: async () =>
      (await readJson(preferences, (value) =>
        preferencesSchema.parse(value),
      )) ?? preferencesSchema.parse({}),
    savePreferences: async (value) => writeJson(preferences, value),
  };
}

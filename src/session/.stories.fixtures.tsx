import { useState } from 'react';

import { fn } from 'storybook/test';

import { applyEdits, createFilm } from '#film';

import { createSessionStore } from './session-store';
import { SessionContext } from './use-session';

import type { Decorator } from '@storybook/react-vite';

import type { StudioBridge } from '#bridge';
import type { Film, Source } from '#film';

import type { SessionStore } from './state';

/** a voice, in hundredths of a second and in steps of loudness */
const VOICE = {
  period: 500,
  speech: 350,
  loud: 160,
  step: 37,
  spread: 60,
  quiet: 30,
};

/** loudness of a voice that speaks with pauses */
export const levels = Uint8Array.from({ length: 6000 }, (_, index) => {
  const { period, speech, loud, step, spread, quiet } = VOICE;

  return index % period < speech ? loud + ((index * step) % spread) : quiet;
});

/** recording of a face */
export const talk: Source = {
  id: 'source-1',
  key: '1111222233334444',
  name: 'Monday take.mp4',
  path: '/footage/Monday take.mp4',
  kind: 'video',
  frames: 1800,
  size: { width: 1920, height: 1080 },
  hasSound: true,
};

/** recording of a screen that has sound */
export const screen: Source = {
  ...talk,
  id: 'source-2',
  key: '2222333344445555',
  name: 'Slot screen.mp4',
  path: '/footage/Slot screen.mp4',
};

/** song without a picture */
export const song: Source = {
  id: 'source-3',
  key: '3333444455556666',
  name: 'Slow morning.m4a',
  path: '/footage/Slow morning.m4a',
  kind: 'audio',
  frames: 1800,
  hasSound: true,
};

/** picture that does not move */
export const picture: Source = {
  ...talk,
  id: 'source-4',
  key: '4444555566667777',
  name: 'Team view.jpg',
  path: '/footage/Team view.jpg',
  kind: 'image',
  frames: undefined,
  hasSound: false,
};

/** film with something on every kind of layer */
export const film: Film = applyEdits(createFilm('Slot launch film'), [
  ...[talk, screen, song, picture].map(
    (source) => ({ type: 'addSource', source }) as const,
  ),
  {
    type: 'addClips',
    clips: [
      { source: talk.id, in: 0, out: 150 },
      { source: talk.id, in: 300, out: 450 },
      { source: talk.id, in: 600, out: 750 },
    ],
  },
  { type: 'setJoin', clip: 'clip-2', join: { kind: 'dissolve', frames: 16 } },
  {
    type: 'addPiece',
    piece: {
      track: 'screen-1',
      source: screen.id,
      clip: 'clip-2',
      at: 330,
      in: 30,
      length: 120,
      place: 'bubble',
    },
  },
  {
    type: 'addPiece',
    piece: {
      track: 'music-1',
      source: song.id,
      clip: 'clip-1',
      at: 0,
      in: 0,
      length: 450,
      gain: -18,
    },
  },
  {
    type: 'addZoom',
    zoom: { clip: 'clip-1', at: 30, length: 90, scale: 1.25, x: 0.5, y: 0.4 },
  },
]);

/**
 * imitates the desktop side
 * @param calls answers that differ from the usual ones
 * @returns calls for the window
 */
export function createBridge(calls: Partial<StudioBridge> = {}): StudioBridge {
  return {
    listFilms: fn(),
    createFilm: fn(),
    openFilm: fn(),
    saveFilm: fn(),
    chooseFootage: fn(async () => []),
    readFootage: fn(),
    preparePreview: fn(),
    exportFilm: fn(async () => '/films/Slot launch film.mp4'),
    cancelExport: fn(),
    showFile: fn(),
    listAccounts: fn<StudioBridge['listAccounts']>().mockResolvedValue([
      { service: 'openai', isConnected: true },
      { service: 'claude', isConnected: true },
    ]),
    connectAccount: fn(),
    disconnectAccount: fn(),
    readSpending: fn<StudioBridge['readSpending']>().mockResolvedValue({
      dollars: 1.84,
      limit: 20,
    }),
    openTranscript: fn(),
    transcribe: fn(),
    cancelTranscribe: fn(),
    askAboutFootage: fn(),
    think: fn(),
    cancelThink: fn(),
    openTalk: fn(),
    saveTalk: fn(),
    readPreferences: fn<StudioBridge['readPreferences']>().mockResolvedValue({
      tools: {},
    }),
    savePreferences: fn(),
    allowDevice: fn(async () => true),
    listScreens: fn(),
    chooseScreen: fn(),
    startRecording: fn(),
    writeRecording: fn(),
    finishRecording: fn(),
    rescueRecordings: fn(async () => []),
    startListening: fn(),
    sendSound: fn(),
    stopListening: fn(),
    getDroppedPath: ({ name }) => `/dropped/${name}`,
    subscribe: () => fn(),
    ...calls,
  };
}

/**
 * opens the example film around a story
 * @param prepare changes the film before the story begins
 * @param calls answers of the desktop side that differ from the usual ones
 * @returns decorator
 */
export function withFilm(
  prepare?: (store: SessionStore) => void,
  calls?: Partial<StudioBridge>,
): Decorator {
  return (Story) => {
    const [store] = useState(() => {
      const created = createSessionStore(
        { id: film.name, film },
        createBridge(calls),
      );

      created.setState({
        previews: Object.fromEntries(film.sources.map(({ key }) => [key, 1])),
        levels: { [talk.key]: levels, [song.key]: levels },
      });
      prepare?.(created);

      return created;
    });

    return (
      <SessionContext value={store}>
        <Story />
      </SessionContext>
    );
  };
}

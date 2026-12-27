import { useState } from 'react';

import { fn } from 'storybook/test';

import { startTalk } from '#assistant';
import { applyEdits, createFilm } from '#film';

import { createSessionStore } from './session-store';
import { SessionContext } from './use-session';

import type { Decorator } from '@storybook/react-vite';

import type { Talk } from '#assistant';
import type { Account, Spending, StudioBridge } from '#bridge';
import type { Edit, Film, Source } from '#film';
import type { Transcript } from '#speech';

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

/** seconds from one word to the next, of which most are heard */
const WORD = { distance: 0.5, length: 0.42 };

/** what is said in the recording of the face, two words in a second */
const SPEECH = `Every week I lost um a morning to finding meetings.
Can we do Tuesday? No, wait. Let me start again.
Slot reads every calendar and offers the three best times.
Is this on? I think the light is wrong, one moment.
One message is enough. Try it today, it is free.
And now something about the price, which I always forget.
We should also show the calendar here, and the button, and maybe the team view as well, so that people see how it works. That was the whole text, I think.`;

/** what is said and seen in the recording of the face */
export const transcript: Transcript = {
  version: 1,
  language: 'en',
  timing: 'exact',
  words: SPEECH.split(/\s+/).map((word, index) => ({
    shown: `${word} `,
    start: index * WORD.distance,
    end: index * WORD.distance + WORD.length,
    ...(word === 'um' && { isFiller: true }),
  })),
  scenes: [
    { start: 0, end: 60, seen: 'A person sits at a desk beside a window.' },
  ],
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

/** conversation in which three suggestions wait */
export const conversation: Talk = {
  ...startTalk(),
  entries: [
    {
      id: 'entry-1',
      author: 'you',
      text: 'What would make the beginning stronger?',
      about: 'Clip 1',
      steps: [],
      suggestions: [],
    },
    {
      id: 'entry-2',
      author: 'eddy',
      text: 'The first sentence is good, it only takes too long. I would also move closer when you name the solution.\n\nThe end of the take belongs to something else.',
      steps: [
        { label: 'Read the film', state: 'done' },
        { label: 'I look for the sentence that carries most.', state: 'note' },
        { label: 'Watched Monday take.mp4 from 0:00 to 0:05', state: 'failed' },
      ],
      suggestions: [
        {
          id: 'suggestion-1',
          number: 1,
          title: 'Say 10 words differently',
          reason: 'It names the problem in half the time.',
          tool: 'change_words',
          input: {
            reason: 'It names the problem in half the time.',
            recording: talk.id,
            word: 0,
            text: 'Every week I lost um a morning to finding meetings.',
            new_text: 'I lost a morning every week.',
          },
          before: 'Every week I lost um a morning to finding meetings.',
          after: 'I lost a morning every week.',
          state: 'waiting',
        },
        {
          id: 'suggestion-2',
          number: 2,
          title: 'Zoom in',
          reason: 'This is what the film is about.',
          tool: 'add_zoom',
          input: {
            reason: 'This is what the film is about.',
            at: { recording: talk.id, word: 20, text: 'Slot reads' },
            seconds: 2,
            scale: 1.2,
            x: 0.5,
            y: 0.4,
          },
          state: 'waiting',
        },
        {
          id: 'suggestion-3',
          number: 3,
          title: 'Cut 1 word',
          reason: 'It belongs to the light, not to the film.',
          tool: 'cut_words',
          input: {
            reason: 'It belongs to the light, not to the film.',
            phrases: [{ recording: talk.id, word: 40, text: 'moment.' }],
          },
          before: 'moment.',
          state: 'waiting',
        },
      ],
    },
  ],
};

/** script whose first line is in the film, in other words than it has now */
export const SCRIPT_EDITS: Edit[] = [
  {
    type: 'addLines',
    lines: [
      { text: 'Every week I lost a morning.', heading: 'The problem' },
      { text: 'Slot reads every calendar and offers the three best times.' },
      { text: 'Then we built Slot.' },
    ],
  },
  {
    type: 'addTake',
    take: {
      line: 'line-1',
      source: talk.id,
      in: 0,
      out: 150,
      text: 'Every week I lost a morning to finding meetings.',
    },
  },
  {
    type: 'addTake',
    take: { line: 'line-2', source: talk.id, in: 300, out: 450 },
  },
];

const accounts: Account[] = [
  { service: 'openai', isConnected: true },
  { service: 'claude', isConnected: true },
];

const spending: Spending = { dollars: 1.84, limit: 20 };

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
    listAccounts: fn(async () => [...accounts]),
    connectAccount: fn(),
    disconnectAccount: fn(),
    readSpending: fn(async () => spending),
    openTranscript: fn(),
    transcribe: fn(),
    cancelTranscribe: fn(),
    askAboutFootage: fn(),
    think: fn(),
    cancelThink: fn(),
    openTalk: fn(),
    saveTalk: fn(),
    readPreferences: fn(async () => ({ tools: {} })),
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

/** store of the story that was opened last, for what the window does not show */
export const opened = {} as { store: SessionStore };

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
        transcripts: { [talk.key]: transcript },
        accounts,
        spending,
      });
      prepare?.(created);
      opened.store = created;

      return created;
    });

    return (
      <SessionContext value={store}>
        <Story />
      </SessionContext>
    );
  };
}

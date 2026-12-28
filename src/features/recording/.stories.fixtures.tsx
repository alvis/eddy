import { useState } from 'react';

import { fn } from 'storybook/test';

import { applyEdits, startHistory } from '#film';
import { useSessionStore } from '#session';

import { film, talk } from '#stories';

import { createRecordingStore } from './stores/recording-store';
import { RecordingContext } from './stores/use-recording';

import type { Decorator } from '@storybook/react-vite';

import type { StudioBridge } from '#bridge';
import type { Film } from '#film';

import type { Capture } from './capture';
import type { RecordingState, RecordingStore } from './stores/state';

/** size of the drawn camera picture */
const CAMERA = { width: 640, height: 360 };

/** position and size of the drawn person */
const PERSON = { x: 320, head: 150, shoulders: 420, radius: 80, width: 190 };

/** time between two drawn pictures */
const PICTURE_MILLISECONDS = 40;

/** loudness of a calm voice, in decibels */
export const VOICE = -14;

/** loudness of a quiet room, in decibels */
export const ROOM = -60;

/** seconds of one measurement in a story */
const MOMENT = 0.1;

/** film with a script of which the third line is missing */
export const script: Film = applyEdits(film, [
  { type: 'setLanguage', language: 'en' },
  {
    type: 'addLines',
    lines: [
      {
        text: 'Every week, I used to lose a whole morning to booking meetings.',
      },
      { text: 'That used to take me eleven messages.' },
      {
        text: 'Now I send one link, and people pick a time that works for them.',
        points: ['one link', 'they pick the time'],
      },
      { text: 'It is free for small teams.' },
    ],
  },
  ...[
    { line: 'line-1', source: talk.id, in: 0, out: 150 },
    { line: 'line-2', source: talk.id, in: 300, out: 450 },
    { line: 'line-4', source: talk.id, in: 600, out: 750 },
  ].map((take) => ({ type: 'addTake', take }) as const),
]);

/**
 * draws somebody in front of a camera, with a silent microphone
 * @returns stream with picture and sound
 */
export function createStream(): MediaStream {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  const sound = new AudioContext().createMediaStreamDestination().stream;
  const { x, head, shoulders, radius, width } = PERSON;

  Object.assign(canvas, CAMERA);

  const draw = (): void => {
    context.fillStyle = '#3d4b5c';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#c9956f';
    context.beginPath();
    context.arc(x, head, radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#26506b';
    context.beginPath();
    context.arc(x, shoulders, width, 0, Math.PI * 2);
    context.fill();
  };

  draw();
  setInterval(draw, PICTURE_MILLISECONDS);

  return new MediaStream([
    ...canvas.captureStream().getTracks(),
    ...sound.getTracks(),
  ]);
}

/**
 * imitates cameras and microphones
 * @param calls answers that differ from the usual ones
 * @returns way to devices that do not exist
 */
export function createCapture(calls: Partial<Capture> = {}): Capture {
  return {
    closeStream: fn(),
    keepAwake: () => fn(),
    listDevices: fn<Capture['listDevices']>(async () => ({
      cameras: [
        { id: 'camera-1', name: 'FaceTime Camera' },
        { id: 'camera-2', name: 'My phone' },
      ],
      microphones: [{ id: 'microphone-1', name: 'Desk microphone' }],
    })),
    measureSound: () => fn(),
    openScreen: fn<Capture['openScreen']>(async () => createStream()),
    openStream: fn<Capture['openStream']>(async () => createStream()),
    readSound: () => fn(),
    recordStreams: fn<Capture['recordStreams']>(async (streams) => ({
      stop: async () => streams.map(({ name }) => `/films/${name}.mov`),
    })),
    watchDevices: () => fn(),
    ...calls,
  };
}

/**
 * imitates a voice in front of the microphone
 * @returns way to devices, and a way to speak
 */
export function createVoice(): {
  capture: Capture;
  speak: (seconds: number, loudness?: number) => void;
} {
  let measure: Parameters<Capture['measureSound']>[1] = fn();

  return {
    capture: createCapture({
      measureSound: (_, onMeasure) => {
        measure = onMeasure;

        return fn();
      },
    }),
    speak: (seconds, loudness = VOICE) => {
      for (let time = 0; time < seconds; time += MOMENT) {
        measure(loudness, MOMENT);
      }
    },
  };
}

/** answers of a computer with a window to show, which reads every recording */
export const studioCalls: Partial<StudioBridge> = {
  listScreens: fn(async () => [
    { id: 'screen:1', name: 'Built-in display' },
    { id: 'window:7', name: 'Slot' },
  ]),
  readFootage: fn(async (path: string) => ({
    key: 'take',
    name: path,
    path,
    kind: 'video' as const,
    frames: 120,
    size: { width: 1920, height: 1080 },
    hasSound: true,
  })),
};

/**
 * puts the recording desk around a story
 * @param state what differs from an empty desk
 * @param prepare uses the desk before the story begins
 * @param opened film with the lines to record
 * @returns decorator, which needs a film around it
 */
export function withDesk(
  state: Partial<RecordingState> = {},
  prepare?: (desk: RecordingStore) => void,
  opened: Film = script,
): Decorator {
  return (Story) => {
    const session = useSessionStore();
    const [desk] = useState(() => {
      localStorage.clear();
      session.setState({ history: startHistory(opened) });

      const created = createRecordingStore(session, createCapture());

      created.setState((current) => ({ ...current, ...state }));
      prepare?.(created);

      return created;
    });

    return (
      <RecordingContext value={desk}>
        <Story />
      </RecordingContext>
    );
  };
}

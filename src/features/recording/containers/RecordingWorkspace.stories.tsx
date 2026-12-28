import { expect, fn, spyOn, waitFor } from 'storybook/test';

import { startHistory } from '#film';
import { withFilm } from '#stories';

import {
  createStream,
  createVoice,
  script,
  studioCalls,
} from '../.stories.fixtures';

import { RecordingWorkspace } from './RecordingWorkspace';

import type { Meta, StoryObj } from '@storybook/react-vite';

import type { StudioBridge } from '#bridge';

/** length of the imitated recording */
const SECONDS = 3;

/** bytes at the start of a part, where a file says what it is */
const BYTES = 64;

/** time that a real recording needs in a story */
const PATIENCE = { timeout: 8000 };

const { capture, speak } = createVoice();

const writeRecording = fn<StudioBridge['writeRecording']>();

const sendSound = fn<StudioBridge['sendSound']>();

const meta = {
  title: 'Features/Recording/RecordingWorkspace',
  component: RecordingWorkspace,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="h-[780px] w-[1512px]">
        <Story />
      </div>
    ),
    withFilm(
      (store) => {
        localStorage.clear();
        store.setState({ history: startHistory(script) });
      },
      {
        ...studioCalls,
        startRecording: fn(async (_, { name }) => name),
        finishRecording: fn(async (id) => `/films/${id}.mov`),
        writeRecording,
        sendSound,
      },
    ),
  ],
} satisfies Meta<typeof RecordingWorkspace>;

export default meta;

type Story = StoryObj<typeof meta>;

export const RecordALine: Story = {
  args: { capture },
  play: async ({ canvas, userEvent }) => {
    await canvas.findByLabelText('Camera picture');
    await expect(canvas.getByText('Missing')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Start now' }),
    );
    await canvas.findByRole('button', { name: 'Stop' });
    speak(SECONDS);
    await expect(await canvas.findByText('0:03.0')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Stop' }));
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Keep it' }),
    );
    await expect(canvas.getByText('All recorded')).toBeVisible();
  },
};

export const RealDevices: Story = {
  // the browser of the tests has a camera and a microphone, yet no screen
  beforeEach: () => {
    spyOn(navigator.mediaDevices, 'getDisplayMedia').mockImplementation(
      async () => createStream(),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await canvas.findByLabelText('Camera picture');
    await userEvent.click(
      canvas.getByRole('switch', { name: 'Also record a screen' }),
    );
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Slot Window' }),
    );
    await userEvent.keyboard(' ');
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Start now' }),
    );
    await canvas.findByRole('button', { name: 'Stop' });
    navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
    await waitFor(
      async () =>
        expect(
          canvas.getByLabelText('Length of the recording'),
        ).toHaveTextContent('0:01.5'),
      PATIENCE,
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Stop' }));
    await canvas.findByRole('region', { name: 'Your take' }, PATIENCE);

    // the person and the screen are two files that begin like any other
    const names = new Set(writeRecording.mock.calls.map(([id]) => id));

    await expect([...names].toSorted()).toEqual([
      'Line 3, take 1',
      'Line 3, take 1, screen',
    ]);

    for (const name of names) {
      const parts = writeRecording.mock.calls
        .filter(([id]) => id === name)
        .flatMap(([, part]) => [...part.slice(0, BYTES)]);

      await expect(String.fromCodePoint(...parts)).toContain('matroska');
    }

    await expect(sendSound).toHaveBeenCalled();
  },
};

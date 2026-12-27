import { expect, waitFor } from 'storybook/test';

import { withFilm } from '#stories';

import {
  createStream,
  ROOM,
  studioCalls,
  VOICE,
  withDesk,
} from '../.stories.fixtures';
import { readSettings } from '../stores/settings';

import { Stage } from './Stage';

import type { Meta, StoryObj } from '@storybook/react-vite';

const { settings } = readSettings();

const stream = createStream();

/** loudness of a room and of the first word in it */
const moments = [ROOM, VOICE];

const meta = {
  title: 'Features/Recording/Stage',
  component: Stage,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="flex h-[560px]">
        <Story />
      </div>
    ),
    withFilm(undefined, studioCalls),
  ],
} satisfies Meta<typeof Stage>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Ready: Story = {
  decorators: [withDesk({ stream })],
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Camera picture')).toBeVisible();
    await expect(
      canvas.getByRole('group', { name: 'Text to read' }),
    ).toHaveTextContent(/^Now I send one link/);
    await expect(canvas.queryByLabelText('Your last position')).toBeNull();
  },
};

export const WithLastPosition: Story = {
  decorators: [withDesk({ stream, settings: { ...settings, hasGhost: true } })],
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Your last position')).toBeVisible();
  },
};

export const Opening: Story = { decorators: [withDesk()] };

export const Problem: Story = {
  decorators: [withDesk({ problem: 'No camera or no microphone was found.' })],
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('alert')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(await canvas.findByLabelText('Camera picture')).toBeVisible();
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
};

export const Countdown: Story = {
  decorators: [withDesk({ stream, phase: 'count', count: 2 })],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('timer')).toHaveTextContent('2');
  },
};

export const LeadIn: Story = {
  decorators: [withDesk({ stream, phase: 'lead' })],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Picture' })).toBeVisible();
    await expect(canvas.getByLabelText('Camera picture')).toBeVisible();
  },
};

export const Replay: Story = {
  decorators: [withDesk({ stream, phase: 'replay' })],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Picture' })).toBeVisible();
    await expect(canvas.queryByLabelText('Camera picture')).toBeNull();
  },
};

export const Review: Story = {
  decorators: [
    withDesk({
      stream,
      phase: 'review',
      remarks: ['4.2 s, planned 4.0 s.'],
      saved: { source: 'source-1', in: 0, out: 90 },
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Hear it in the film' }),
    );
    await expect(canvas.queryByLabelText('Camera picture')).toBeNull();
  },
};

export const Kept: Story = {
  decorators: Review.decorators,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Keep it' }));
    await expect(canvas.queryByRole('status')).toBeNull();
  },
};

export const OnceMore: Story = {
  decorators: Review.decorators,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Once more' }));
    await expect(await canvas.findByLabelText('Picture')).toBeVisible();
  },
};

export const ScreenChoice: Story = {
  decorators: [
    withDesk({ stream }, (desk) => {
      void desk.getState().offerScreens();
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Slot Window' }),
    );
    await waitFor(async () =>
      expect(
        canvas.queryByRole('region', { name: 'Choose a screen' }),
      ).toBeNull(),
    );
  },
};

export const NoScreen: Story = {
  decorators: ScreenChoice.decorators,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Cancel' }),
    );
    await expect(
      canvas.queryByRole('region', { name: 'Choose a screen' }),
    ).toBeNull();
  },
};

export const VoiceOnly: Story = {
  decorators: [
    withDesk({
      stream,
      phase: 'read',
      moments,
      settings: { ...settings, kind: 'voice' },
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Sound' })).toBeVisible();
    await expect(canvas.queryByLabelText('Camera picture')).toBeNull();
  },
};

export const Talk: Story = {
  decorators: [withDesk({ stream, settings: { ...settings, kind: 'talk' } })],
  play: async ({ canvas }) => {
    await expect(canvas.queryByLabelText('Camera picture')).toBeNull();
  },
};

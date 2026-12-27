import { expect } from 'storybook/test';

import { SoundWave } from './SoundWave';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** somebody who speaks with short breaths, in moments and decibels */
const VOICE = {
  period: 40,
  speech: 32,
  loud: -8,
  step: 37,
  spread: 25,
  room: -58,
};

const moments = Array.from({ length: 200 }, (_, index) => {
  const { period, speech, loud, step, spread, room } = VOICE;

  return index % period < speech ? loud - ((index * step) % spread) : room;
});

const meta = {
  title: 'Features/Recording/SoundWave',
  component: SoundWave,
  tags: ['autodocs'],
  args: { moments, isRecording: true },
} satisfies Meta<typeof SoundWave>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Recording: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Sound' })).toHaveAttribute(
      'viewBox',
      '0 0 400 100',
    );
  },
};

export const Waiting: Story = { args: { isRecording: false } };

export const Empty: Story = { args: { moments: [], isRecording: false } };

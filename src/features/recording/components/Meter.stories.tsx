import { expect } from 'storybook/test';

import { Meter } from './Meter';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/Meter',
  component: Meter,
  tags: ['autodocs'],
  args: { loudness: -14, verdict: 'good' },
} satisfies Meta<typeof Meter>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Good: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Good level.');
  },
};

export const TooLoud: Story = { args: { loudness: -1, verdict: 'loud' } };

export const NoisyRoom: Story = { args: { loudness: -36, verdict: 'noisy' } };

export const Nothing: Story = {
  args: { loudness: -90, verdict: 'silent' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'No sound arrives. Check the microphone.',
    );
  },
};

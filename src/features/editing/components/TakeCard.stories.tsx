import { expect, fn } from 'storybook/test';

import { song, talk } from '#stories';

import { TakeCard } from './TakeCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/TakeCard',
  component: TakeCard,
  tags: ['autodocs'],
  args: {
    take: { id: 'take-1', line: 'line-1', source: talk.id, in: 30, out: 156 },
    source: talk,
    rate: { num: 30, den: 1 },
    number: 2,
    isInFilm: false,
    isOutdated: false,
    onClick: fn(),
  },
} satisfies Meta<typeof TakeCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const card = canvas.getByRole('button', { name: 'Take 2 0:04.06' });

    await expect(card).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(card);
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const InTheFilm: Story = {
  args: { isInFilm: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('In the film')).toBeVisible();
  },
};

export const OlderWords: Story = { args: { isOutdated: true } };

export const FromAPhone: Story = {
  args: { source: { ...talk, size: { width: 1080, height: 1920 } } },
};

export const VoiceOnly: Story = {
  args: { source: song },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Voice only')).toBeVisible();
  },
};

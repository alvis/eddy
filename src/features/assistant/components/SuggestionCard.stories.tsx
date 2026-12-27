import { expect, fn } from 'storybook/test';

import { conversation } from '#stories';

import { SuggestionCard } from './SuggestionCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

const [change, zoom] = conversation.entries[1]!.suggestions;

const meta = {
  title: 'Features/Assistant/SuggestionCard',
  component: SuggestionCard,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-[340px] bg-panel p-3">
        <Story />
      </div>
    ),
  ],
  args: {
    suggestion: change!,
    time: '0:00.00',
    isOpened: false,
    isPlayed: false,
    onOpen: fn(),
    onPreview: fn(),
    onAccept: fn(),
    onDecline: fn(),
  },
} satisfies Meta<typeof SuggestionCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Go to 0:00.00 in the film' }),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Play it' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Accept' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Decline' }));
    await expect(args.onOpen).toHaveBeenCalledOnce();
    await expect(args.onPreview).toHaveBeenCalledOnce();
    await expect(args.onAccept).toHaveBeenCalledOnce();
    await expect(args.onDecline).toHaveBeenCalledOnce();
    await expect(canvas.getByText(/finding meetings/).tagName).toBe('DEL');
    await expect(canvas.getByText('I lost a morning every week.').tagName).toBe(
      'INS',
    );
  },
};

export const Played: Story = {
  args: { suggestion: zoom!, isOpened: true, isPlayed: true },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Stop' }));
    await expect(args.onPreview).toHaveBeenCalledOnce();
  },
};

export const Outdated: Story = {
  args: { time: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/does not fit any more/)).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Accept' })).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Decline' })).toBeVisible();
  },
};

export const Accepted: Story = {
  args: {
    suggestion: { ...change!, state: 'accepted' },
    time: undefined,
    onTakeBack: fn(),
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText('Accepted')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Undo' }));
    await expect(args.onTakeBack).toHaveBeenCalledOnce();
  },
};

export const Declined: Story = {
  args: { suggestion: { ...zoom!, state: 'declined' }, time: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Declined')).toBeVisible();
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

import { expect, fn } from 'storybook/test';

import { Transport } from './Transport';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/Transport',
  component: Transport,
  tags: ['autodocs'],
  args: {
    frame: 130,
    frames: 1935,
    rate: { num: 30, den: 1 },
    isPlaying: false,
    onToggle: fn(),
    onStep: fn(),
  },
} satisfies Meta<typeof Transport>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Paused: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByLabelText('Position')).toHaveTextContent(
      '0:04.10',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Play' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Previous cut' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Next cut' }));
    await expect(args.onToggle).toHaveBeenCalledOnce();
    await expect(args.onStep).toHaveBeenNthCalledWith(1, -1);
    await expect(args.onStep).toHaveBeenNthCalledWith(2, 1);
  },
};

export const Playing: Story = {
  args: { isPlaying: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Pause' })).toBeEnabled();
  },
};

export const Empty: Story = { args: { frame: 0, frames: 0 } };

import { expect, fn } from 'storybook/test';

import { RecordButton } from './RecordButton';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/RecordButton',
  component: RecordButton,
  tags: ['autodocs'],
  args: {
    label: 'Record',
    isRunning: false,
    isRecording: true,
    onClick: fn(),
  },
} satisfies Meta<typeof RecordButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Ready: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const Running: Story = { args: { label: 'Stop', isRunning: true } };

export const Talk: Story = {
  args: { label: 'Start the text', isRecording: false },
};

export const Waiting: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button')).toBeDisabled();
  },
};

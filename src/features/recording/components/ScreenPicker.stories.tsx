import { expect, fn } from 'storybook/test';

import { ScreenPicker } from './ScreenPicker';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/ScreenPicker',
  component: ScreenPicker,
  tags: ['autodocs'],
  args: {
    screens: [
      { id: 'screen:1', name: 'Built-in display' },
      { id: 'window:7', name: 'Slot' },
    ],
    onPick: fn(),
    onCancel: fn(),
  },
} satisfies Meta<typeof ScreenPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByRole('button', { name: 'Built-in display Whole screen' }),
    ).toBeEnabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Slot Window' }));
    await expect(args.onPick).toHaveBeenCalledWith(args.screens[1]);
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(args.onCancel).toHaveBeenCalledOnce();
  },
};

export const Empty: Story = {
  args: { screens: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^No window was found/)).toBeVisible();
  },
};

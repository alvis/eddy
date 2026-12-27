import { expect, fn } from 'storybook/test';

import { Choice } from './Choice';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/Choice',
  component: Choice,
  tags: ['autodocs'],
  args: {
    label: 'Camera',
    options: [
      { value: '', label: 'The usual one' },
      { value: 'camera-2', label: 'My phone' },
    ],
    value: '',
    onChoose: fn(),
  },
} satisfies Meta<typeof Choice>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const list = canvas.getByRole('combobox', { name: 'Camera' });

    await expect(list).toHaveDisplayValue('The usual one');
    await userEvent.selectOptions(list, 'My phone');
    await expect(args.onChoose).toHaveBeenCalledWith('camera-2');
  },
};

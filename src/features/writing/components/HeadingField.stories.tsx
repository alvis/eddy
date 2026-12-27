import { expect, fn } from 'storybook/test';

import { HeadingField } from './HeadingField';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Writing/HeadingField',
  component: HeadingField,
  tags: ['autodocs'],
  args: { heading: 'The problem', onWrite: fn() },
} satisfies Meta<typeof HeadingField>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByLabelText('Title of the scene');

    await userEvent.type(field, ' today {Enter}');
    await expect(args.onWrite).toHaveBeenCalledWith('The problem today');
  },
};

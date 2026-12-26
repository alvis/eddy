import { expect, fn } from 'storybook/test';

import { IconButton } from './IconButton';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Components/Primitives/IconButton',
  component: IconButton,
  tags: ['autodocs'],
  args: { icon: 'undo', label: 'Undo', onClick: fn() },
} satisfies Meta<typeof IconButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Undo' }));
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const Disabled: Story = { args: { disabled: true } };

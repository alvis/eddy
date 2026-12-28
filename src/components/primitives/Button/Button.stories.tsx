import { expect, fn } from 'storybook/test';

import { Button } from './Button';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Components/Primitives/Button',
  component: Button,
  tags: ['autodocs'],
  args: { children: 'Export', onClick: fn() },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Plain: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Export' }));
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const Primary: Story = { args: { variant: 'primary', size: 'large' } };

export const Quiet: Story = { args: { variant: 'quiet' } };

export const SmallWithIcon: Story = { args: { icon: 'plus', size: 'small' } };

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button')).toBeDisabled();
  },
};

import { expect, fn } from 'storybook/test';

import { Toggle } from './Toggle';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/Toggle',
  component: Toggle,
  tags: ['autodocs'],
  args: { label: 'Text follows your voice', isOn: true, onToggle: fn() },
} satisfies Meta<typeof Toggle>;

export default meta;

type Story = StoryObj<typeof meta>;

export const On: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const toggle = canvas.getByRole('switch', { name: args.label });

    await expect(toggle).toBeChecked();
    await userEvent.click(toggle);
    await expect(args.onToggle).toHaveBeenCalledWith(false);
  },
};

export const Off: Story = {
  args: { isOn: false },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('switch'));
    await expect(args.onToggle).toHaveBeenCalledWith(true);
  },
};

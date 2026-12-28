import { expect, fn } from 'storybook/test';

import { Segments } from './Segments';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Components/Primitives/Segments',
  component: Segments,
  tags: ['autodocs'],
  args: {
    label: 'Panel',
    options: [
      { value: 'library', label: 'Library' },
      { value: 'helpers', label: 'AI helpers' },
    ],
    value: 'library',
    onChoose: fn(),
  },
} satisfies Meta<typeof Segments>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.getByRole('button', { pressed: true }),
    ).toHaveTextContent('Library');
    await userEvent.click(canvas.getByRole('button', { name: 'AI helpers' }));
    await expect(args.onChoose).toHaveBeenCalledWith('helpers');
  },
};

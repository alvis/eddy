import { expect } from 'storybook/test';

import { Ruler } from './Ruler';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/Ruler',
  component: Ruler,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="relative h-[26px] overflow-hidden">
        <Story />
      </div>
    ),
  ],
  args: {
    rate: { num: 30, den: 1 },
    pixelsPerFrame: 0.8,
    visible: { start: 0, end: 1024 },
  },
} satisfies Meta<typeof Ruler>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('0:05')).toBeVisible();
  },
};

export const Close: Story = {
  args: { pixelsPerFrame: 6 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('0:00.15')).toBeVisible();
  },
};

export const FarAway: Story = {
  args: { pixelsPerFrame: 0.001 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('10:00')).toBeInTheDocument();
  },
};

import { expect } from 'storybook/test';

import { picture, talk } from '../.stories.fixtures';

import { Thumbnails } from './Thumbnails';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/Thumbnails',
  component: Thumbnails,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="relative h-11 bg-control">
        <Story />
      </div>
    ),
  ],
  args: {
    source: talk,
    rate: { num: 30, den: 1 },
    first: 0,
    width: 800,
    height: 45,
    pixelsPerFrame: 0.8,
    visible: { start: 0, end: 400 },
  },
} satisfies Meta<typeof Thumbnails>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const slots = canvasElement.querySelectorAll('span');

    // 400 pixels hold five pictures of 80 pixels
    await expect([...slots].map(({ style }) => style.left)).toEqual([
      '0px',
      '80px',
      '160px',
      '240px',
      '320px',
    ]);
  },
};

export const ShortRecording: Story = {
  args: { source: { ...talk, frames: 300 }, first: 200 },
};

export const Still: Story = {
  args: { source: picture },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('span')).toHaveStyle({
      backgroundSize: 'cover',
    });
  },
};

export const OutOfSight: Story = {
  args: { visible: { start: 2048, end: 3072 } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('span')).toHaveLength(0);
  },
};

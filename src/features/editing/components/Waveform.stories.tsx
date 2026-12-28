import { expect } from 'storybook/test';

import { levels } from '../.stories.fixtures';

import { Waveform } from './Waveform';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/Waveform',
  component: Waveform,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="relative h-8 text-layer-voice">
        <Story />
      </div>
    ),
  ],
  args: {
    levels,
    rate: { num: 30, den: 1 },
    first: 0,
    width: 700,
    height: 30,
    pixelsPerFrame: 0.8,
    visible: { start: 0, end: 512 },
  },
} satisfies Meta<typeof Waveform>;

export default meta;

type Story = StoryObj<typeof meta>;

/** position in the middle of the first speech, in pixels */
const SPEECH = 30;

/** position in the middle of the pause after it, in pixels */
const PAUSE = 99;

/**
 * measures how much of a column is drawn
 * @param canvas canvas with the waveform
 * @param x position in pixels of the page
 * @returns number of drawn pixels
 */
function countDrawn(canvas: HTMLCanvasElement, x: number): number {
  const left = Math.round(x * devicePixelRatio);
  const { data } = canvas
    .getContext('2d')!
    .getImageData(left, 0, 1, canvas.height);

  // red, green, blue and how solid the pixel is
  return new Uint32Array(data.buffer, data.byteOffset, canvas.height).filter(
    (pixel) => pixel > 0,
  ).length;
}

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = canvasElement.querySelector('canvas')!;

    // speech lasts 3.5 of 5 seconds, which is 84 of 120 pixels
    const speech = countDrawn(canvas, SPEECH);
    const pause = countDrawn(canvas, PAUSE);

    await expect(speech).toBeGreaterThan(pause * 2);
    await expect(canvas).toHaveStyle({ width: '512px' });
  },
};

export const OutOfSight: Story = {
  args: { visible: { start: 1024, end: 2048 } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('canvas')).toHaveStyle({
      width: '0px',
    });
  },
};

import { expect } from 'storybook/test';

import { film, withFilm } from '../.stories.fixtures';
import { drag } from '../dragging.stories.helpers';

import { FaceLane } from './FaceLane';

import type { Meta, StoryObj } from '@storybook/react-vite';

const track = film.tracks.find(({ kind }) => kind === 'face')!;

const meta = {
  title: 'Features/Editing/FaceLane',
  component: FaceLane,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="relative" style={{ height: 46 }}>
        <Story />
      </div>
    ),
    withFilm(),
  ],
  // 450 frames take 450 pixels
  args: { track, pixelsPerFrame: 1, visible: { start: 0, end: 1024 } },
} satisfies Meta<typeof FaceLane>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * measures where something is
 * @param element part of the timeline
 * @returns left edge and width in pixels
 */
function measure(element: Element): { left: number; width: number } {
  const { left, width } = element.parentElement!.getBoundingClientRect();
  const { left: start } =
    element.parentElement!.parentElement!.getBoundingClientRect();

  return { left: Math.round(left - start), width: Math.round(width) };
}

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const getClip = (name: string): HTMLElement =>
      canvas.getByRole('button', { name: `${name}, Monday take.mp4` });

    await expect(measure(getClip('Clip 2'))).toEqual({ left: 150, width: 149 });
    await userEvent.click(getClip('Clip 2'));
    await expect(getClip('Clip 2')).toHaveAttribute('aria-pressed', 'true');

    // the end of the first clip moves, and the second one follows it
    const [, end] = canvasElement.querySelectorAll('[data-side]');

    await drag(end!, { x: -30 });
    await expect(measure(getClip('Clip 2'))).toMatchObject({ left: 120 });

    // a shaking hand moves nothing
    await drag(getClip('Clip 1'), { x: 2 });
    await expect(measure(getClip('Clip 1'))).toMatchObject({ left: 0 });

    // the last clip goes to the start
    const last = getClip('Clip 3');

    await drag(last, { x: -400 });
    await expect(measure(getClip('Clip 1'))).toMatchObject({ width: 149 });
    await expect(measure(getClip('Clip 2'))).toMatchObject({ width: 119 });

    await userEvent.click(
      canvas.getByRole('button', { name: /before clip 2/ }),
    );
    await expect(
      canvas.getByRole('button', { name: /before clip 2/ }),
    ).toHaveAttribute('aria-pressed', 'true');
  },
};

export const Canceled: Story = {
  play: async ({ canvas, canvasElement }) => {
    const [start] = canvasElement.querySelectorAll('[data-side]');

    await drag(start!, { x: 40 }, { isCanceled: true });
    await expect(
      measure(canvas.getByRole('button', { name: /^Clip 1/ })),
    ).toMatchObject({ width: 149 });
  },
};

export const Locked: Story = {
  args: { track: { ...track, isLocked: true } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvasElement.querySelector('[data-side]')).toBeNull();
    await drag(canvas.getByRole('button', { name: /^Clip 3/ }), { x: -400 });
    await expect(
      measure(canvas.getByRole('button', { name: /^Clip 3/ })),
    ).toMatchObject({ left: 300 });
  },
};

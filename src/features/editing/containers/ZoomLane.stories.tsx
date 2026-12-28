import { expect } from 'storybook/test';

import { film, withFilm } from '../.stories.fixtures';
import { drag } from '../dragging.stories.helpers';

import { ZoomLane } from './ZoomLane';

import type { Meta, StoryObj } from '@storybook/react-vite';

const track = film.tracks.find(({ kind }) => kind === 'zoom')!;

const meta = {
  title: 'Features/Editing/ZoomLane',
  component: ZoomLane,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="relative" style={{ height: 20 }}>
        <Story />
      </div>
    ),
    withFilm(),
  ],
  // 450 frames take 450 pixels
  args: { track, pixelsPerFrame: 1, visible: { start: 0, end: 1024 } },
} satisfies Meta<typeof ZoomLane>;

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
    const zoom = canvas.getByRole('button', { name: 'Zoom to 125%' });

    await expect(measure(zoom)).toEqual({ left: 30, width: 89 });
    await userEvent.click(zoom);
    await expect(zoom).toHaveAttribute('aria-pressed', 'true');
    await drag(zoom, { x: 20 });

    const [start, end] = canvasElement.querySelectorAll('[data-side]');

    await drag(start!, { x: -10 });
    await drag(end!, { x: -20 });
    await expect(measure(zoom)).toEqual({ left: 40, width: 79 });
  },
};

export const OutOfSight: Story = {
  args: { visible: { start: 512, end: 1024 } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

export const Hidden: Story = {
  args: { track: { ...track, isHidden: true } },
};

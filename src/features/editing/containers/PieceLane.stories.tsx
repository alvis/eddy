import { expect } from 'storybook/test';

import { film, withFilm } from '../.stories.fixtures';
import { drag } from '../dragging.stories.helpers';

import { PieceLane } from './PieceLane';

import type { Meta, StoryObj } from '@storybook/react-vite';

const track = film.tracks.find(({ kind }) => kind === 'screen')!;

const meta = {
  title: 'Features/Editing/PieceLane',
  component: PieceLane,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="relative" style={{ height: 24 }}>
        <Story />
      </div>
    ),
    withFilm(),
  ],
  // 450 frames take 450 pixels
  args: { track, pixelsPerFrame: 1, visible: { start: 0, end: 1024 } },
} satisfies Meta<typeof PieceLane>;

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

export const Screen: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const getPiece = (): HTMLElement =>
      canvas.getByRole('button', { name: 'Slot screen.mp4 on Screen' });

    await expect(measure(getPiece())).toEqual({ left: 180, width: 119 });
    await userEvent.click(getPiece());
    await expect(getPiece()).toHaveAttribute('aria-pressed', 'true');

    await drag(getPiece(), { x: 50 });
    await expect(measure(getPiece())).toMatchObject({ left: 230 });

    // sticks to the cut at 150
    await drag(getPiece(), { x: -76 });
    await expect(measure(getPiece())).toMatchObject({ left: 150 });

    const [start, end] = canvasElement.querySelectorAll('[data-side]');

    await drag(start!, { x: 20 });
    await drag(end!, { x: 30 });
    await expect(measure(getPiece())).toEqual({ left: 170, width: 129 });
  },
};

export const Hidden: Story = {
  args: { track: { ...track, isHidden: true } },
};

export const Music: Story = {
  args: { track: film.tracks.find(({ kind }) => kind === 'music')! },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('canvas')).toBeVisible();
  },
};

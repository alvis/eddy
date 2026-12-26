import { useRef } from 'react';

import { expect, waitFor } from 'storybook/test';

import { withFilm } from '../.stories.fixtures';
import { useEditingStore } from '../hooks/useEditing';

import { Playhead } from './Playhead';

import type { Meta, StoryObj } from '@storybook/react-vite';
import type { FC } from 'react';

/**
 * shows the playhead in something that scrolls
 * @param props props of the component
 * @param props.pixelsPerFrame width of one frame
 * @returns rendered element
 */
const ScrollingPlayhead: FC<{ pixelsPerFrame: number }> = ({
  pixelsPerFrame,
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const store = useEditingStore();

  return (
    <>
      <div
        ref={scrollerRef}
        className="h-20 w-[400px] overflow-auto"
        role="region">
        <div className="relative h-10 w-[4000px]">
          <Playhead pixelsPerFrame={pixelsPerFrame} scrollerRef={scrollerRef} />
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          store.getState().seek(0);
        }}>
        Start
      </button>
      <button
        type="button"
        onClick={() => {
          store.getState().seek(FAR);
        }}>
        Far
      </button>
      <button
        type="button"
        onClick={() => {
          store.getState().setPlaying(true);
          store.getState().seek(NEAR_EDGE);
        }}>
        Play
      </button>
    </>
  );
};

/** frame outside the part that is visible at first */
const FAR = 400;

/** frame close to the right edge once the timeline shows `FAR` */
const NEAR_EDGE = 440;

const meta = {
  title: 'Features/Editing/Playhead',
  component: ScrollingPlayhead,
  tags: ['autodocs'],
  decorators: [withFilm()],
  args: { pixelsPerFrame: 2 },
} satisfies Meta<typeof ScrollingPlayhead>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const scroller = canvas.getByRole('region');

    await expect(scroller.scrollLeft).toBe(0);
    // 800 pixels, with 252 visible and 40 to the edge
    await userEvent.click(canvas.getByRole('button', { name: 'Far' }));
    await waitFor(async () =>
      expect(scroller).toMatchObject({ scrollLeft: 588 }),
    );
    // turns the page while it plays
    await userEvent.click(canvas.getByRole('button', { name: 'Play' }));
    await waitFor(async () =>
      expect(scroller).toMatchObject({ scrollLeft: 840 }),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Start' }));
    await waitFor(async () => expect(scroller.scrollLeft).toBe(0));
  },
};

import { expect, fireEvent } from 'storybook/test';

import { picture, withFilm } from '../.stories.fixtures';
import { SOURCE_DRAG_TYPE } from '../components/SourceCard';
import { drag } from '../dragging.stories.helpers';
import { useEditing } from '../hooks/useEditing';

import { Timeline } from './Timeline';

import type { Meta, StoryObj } from '@storybook/react-vite';
import type { FC } from 'react';

/**
 * shows the position of the playhead, which the timeline only draws
 * @returns rendered element
 */
const Position: FC = () => (
  <output>{useEditing((state) => state.frame)}</output>
);

/** one pixel for each frame */
const PIXELS_PER_SECOND = 30;

/** where the pointer goes down and where it moves, in pixels and frames */
const POINTER = { from: 100, to: 160 };

/** where files are dropped, in pixels and frames */
const DROP = 240;

/** distance that stays inside a layer, in pixels */
const INSIDE = 4;

const meta = {
  title: 'Features/Editing/Timeline',
  component: Timeline,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="flex w-[900px] flex-col">
        <Story />
      </div>
    ),
  ],
  render: (args) => (
    <>
      <Timeline {...args} />
      <Position />
    </>
  ),
} satisfies Meta<typeof Timeline>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * drops a file of the library on a layer
 * @param target layer it is dropped on
 * @param source id of the file, nothing when something else is dropped
 */
async function drop(target: Element, source?: string): Promise<void> {
  const { left, top } = target.getBoundingClientRect();
  const dataTransfer = new DataTransfer();

  if (source) {
    dataTransfer.setData(SOURCE_DRAG_TYPE, source);
  }

  for (const type of ['dragover', 'drop']) {
    target.dispatchEvent(
      new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: left + DROP,
        clientY: top + INSIDE,
        dataTransfer,
      }),
    );
  }

  await new Promise(requestAnimationFrame);
}

export const Default: Story = {
  decorators: [
    withFilm(({ getState }) => {
      getState().setScale(PIXELS_PER_SECOND);
    }),
  ],
  play: async ({ canvas, canvasElement }) => {
    const position = canvas.getByRole('status');
    const lane = (id: string): Element =>
      canvasElement.querySelector(`[data-track="${CSS.escape(id)}"]`)!;
    const { left, top } = lane('effect-1').getBoundingClientRect();

    // the right button opens menus elsewhere and moves nothing
    await fireEvent.pointerDown(lane('effect-1'), { button: 2 });
    await fireEvent.pointerDown(lane('effect-1'), {
      button: 0,
      clientX: left + POINTER.from,
      clientY: top + INSIDE,
    });
    await expect(position).toHaveTextContent('100');
    await fireEvent.pointerMove(document, { clientX: left + POINTER.to });
    await fireEvent.pointerUp(document);
    await expect(position).toHaveTextContent('160');

    await drop(lane('screen-1'), picture.id);
    await expect(
      canvas.getByRole('button', { name: 'Team view.jpg on Screen' }),
    ).toBeVisible();

    // pictures are drawn for a page at a time, so a short way changes nothing
    const scroller = canvas.getByRole('region', { name: 'Timeline' });
    const getThumbnails = (): number =>
      lane('face').querySelectorAll(':scope span').length;
    const before = getThumbnails();

    scroller.scrollLeft = 20;
    await fireEvent.scroll(scroller);
    await expect(getThumbnails()).toBe(before);

    // the voice belongs to the clips, and other things are no footage
    await drop(lane('voice'), picture.id);
    await drop(lane('screen-1'));
    await expect(
      canvas.getAllByRole('button', { name: /Team view/ }),
    ).toHaveLength(1);
  },
};

export const MovingBetweenLayers: Story = {
  decorators: [
    withFilm(({ getState }) => {
      getState().setScale(PIXELS_PER_SECOND);
      getState().edit([
        { type: 'addTrack', track: { kind: 'screen', name: 'Phone' } },
      ]);
    }),
  ],
  play: async ({ canvas, canvasElement }) => {
    const target = canvasElement.querySelector('[data-track="screen-2"]')!;
    const voice = canvasElement.querySelector('[data-track="voice"]')!;
    const getScreen = (): HTMLElement =>
      canvas.getByRole('button', { name: /^Slot screen.mp4 on/ });
    const getDistance = (lane: Element): number =>
      lane.getBoundingClientRect().top +
      lane.clientHeight / 2 -
      getScreen().getBoundingClientRect().top -
      getScreen().clientHeight / 2;

    await drag(getScreen(), { x: 0, y: getDistance(target) });
    await expect(getScreen()).toHaveAccessibleName('Slot screen.mp4 on Phone');

    // a screen makes no sense among the sounds
    await drag(getScreen(), { x: 0, y: getDistance(voice) });
    await expect(getScreen()).toHaveAccessibleName('Slot screen.mp4 on Phone');

    // sounds may lie on any layer for sounds, except the voice of the clips
    const getSong = (): HTMLElement =>
      canvas.getByRole('button', { name: /^Slow morning.m4a on/ });
    const effects = canvasElement.querySelector('[data-track="effect-1"]')!;
    const getStep = (lane: Element): number =>
      lane.getBoundingClientRect().top -
      getSong().getBoundingClientRect().top +
      INSIDE;

    await drag(getSong(), { x: 0, y: getStep(voice) });
    await expect(getSong()).toHaveAccessibleName('Slow morning.m4a on Music');
    await drag(getSong(), { x: 0, y: getStep(effects) });
    await expect(getSong()).toHaveAccessibleName('Slow morning.m4a on Effects');
  },
};

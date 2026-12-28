import { expect } from 'storybook/test';

import { getPreviewUrl, PREVIEW_FILES } from '#bridge';
import { applyEdits, createFilm } from '#film';
import { song, talk, withFilm } from '#stories';

import { withDesk } from '../.stories.fixtures';

import { Ghost } from './Ghost';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** last moment of the second clip, in seconds */
const BEFORE_CUT = 14.93;

const meta = {
  title: 'Features/Recording/Ghost',
  component: Ghost,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="relative h-[360px] w-[640px] bg-ground">
        <Story />
      </div>
    ),
    withDesk(),
    withFilm(),
  ],
} satisfies Meta<typeof Ghost>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    const video = canvas.getByLabelText<HTMLVideoElement>('Your last position');

    await expect(video.src).toBe(getPreviewUrl(talk.key, PREVIEW_FILES.video));
    // two frames before the line in front of the missing one ends
    await expect(video.currentTime).toBeCloseTo(BEFORE_CUT, 1);
  },
};

export const OnlyThisLine: Story = {
  decorators: [
    withDesk(
      {},
      undefined,
      applyEdits(createFilm('One line'), [
        { type: 'addSource', source: talk },
        { type: 'addLines', lines: [{ text: 'It is free.' }] },
        {
          type: 'addTake',
          take: { line: 'line-1', source: 'source-1', in: 0, out: 90 },
        },
        { type: 'chooseTake', take: 'take-1' },
      ]),
    ),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Your last position')).toBeVisible();
  },
};

export const Nothing: Story = {
  decorators: [withDesk({}, undefined, createFilm('Empty'))],
  play: async ({ canvas }) => {
    await expect(canvas.queryByLabelText('Your last position')).toBeNull();
  },
};

export const VoiceBefore: Story = {
  decorators: [
    withDesk(
      {},
      undefined,
      applyEdits(createFilm('Voice'), [
        { type: 'addSource', source: song },
        { type: 'addClips', clips: [{ source: 'source-1', in: 0, out: 90 }] },
      ]),
    ),
  ],
  play: Nothing.play,
};

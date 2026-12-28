import { expect } from 'storybook/test';

import { film, withFilm } from '../.stories.fixtures';

import { VoiceLane } from './VoiceLane';

import type { Meta, StoryObj } from '@storybook/react-vite';

const track = film.tracks.find(({ kind }) => kind === 'voice')!;

const meta = {
  title: 'Features/Editing/VoiceLane',
  component: VoiceLane,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="relative h-8">
        <Story />
      </div>
    ),
  ],
  args: { track, pixelsPerFrame: 1, visible: { start: 0, end: 1024 } },
} satisfies Meta<typeof VoiceLane>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  decorators: [withFilm()],
  play: async ({ canvasElement }) => {
    // every clip draws the loudness of its own part
    const [lane] = canvasElement.querySelectorAll('.text-layer-voice');
    const clips = [...lane!.children];

    await expect(clips).toHaveLength(film.clips.length);

    for (const clip of clips) {
      await expect(clip.querySelector(':scope canvas')).toBeVisible();
    }
  },
};

export const Muted: Story = {
  decorators: [withFilm()],
  args: { track: { ...track, isMuted: true } },
};

export const StillListening: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ levels: {} });
    }),
  ],
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('canvas')).toBeNull();
  },
};

import { expect } from 'storybook/test';

import { film, withFilm } from '../.stories.fixtures';

import { TrackRow } from './TrackRow';

import type { Meta, StoryObj } from '@storybook/react-vite';

const [zoom, screen] = film.tracks;

const meta = {
  title: 'Features/Editing/TrackRow',
  component: TrackRow,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="grid grid-cols-[148px_1fr]">
        <Story />
      </div>
    ),
    withFilm(),
  ],
  args: {
    track: screen!,
    pixelsPerFrame: 1,
    visible: { start: 0, end: 1024 },
  },
} satisfies Meta<typeof TrackRow>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Screen: Story = {
  play: async ({ canvas, userEvent }) => {
    const name = canvas.getByRole('button', { name: 'Screen' });

    await userEvent.click(name);
    await expect(name).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Hide Screen' }));
  },
};

export const Zooms: Story = {
  args: { track: zoom! },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Zoom to 125%' }),
    ).toBeVisible();
  },
};

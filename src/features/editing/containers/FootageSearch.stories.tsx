import { expect } from 'storybook/test';

import { film, opened, song, talk, transcript, withFilm } from '#stories';

import { FootageSearch } from './FootageSearch';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/FootageSearch',
  component: FootageSearch,
  tags: ['autodocs'],
  decorators: [
    withFilm((store) => {
      store.setState({
        transcripts: { [talk.key]: transcript, [song.key]: transcript },
      });
    }),
    (Story) => (
      <div className="flex h-[480px] w-80 bg-panel">
        <Story />
      </div>
    ),
  ],
  args: { query: 'price' },
} satisfies Meta<typeof FootageSearch>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    // a song has nothing for the main lane
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2);
    await expect(
      canvas.getByText('Said in Monday take.mp4, 0:25'),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Add' }));

    const { clips } = opened.store.getState().history.film;

    await expect(clips).toHaveLength(film.clips.length + 1);
    await expect(clips[0]!.in).toBeGreaterThan(film.clips.at(-1)!.in);
  },
};

export const Seen: Story = {
  args: { query: 'window' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText('Seen in Monday take.mp4, 0:00'),
    ).toBeVisible();
  },
};

export const Nothing: Story = {
  args: { query: 'elephant' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Nothing fits/)).toBeVisible();
  },
};

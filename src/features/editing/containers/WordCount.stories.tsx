import { expect } from 'storybook/test';

import { withFilm } from '#stories';

import { WordCount } from './WordCount';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/WordCount',
  component: WordCount,
  tags: ['autodocs'],
  decorators: [withFilm()],
} satisfies Meta<typeof WordCount>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^30 of \d+$/)).toBeVisible();
  },
};

export const WithoutWords: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ transcripts: {} });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/of/)).toBeNull();
  },
};

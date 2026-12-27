import { expect } from 'storybook/test';

import { getScript } from '#session';

import { film, talk, transcript, withFilm } from '#stories';

import { PassageCard } from './PassageCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

import type { Passage } from '#speech';

const [passage] = getScript(film, { [talk.key]: transcript })
  .items as Passage[];

const meta = {
  title: 'Features/Editing/PassageCard',
  component: PassageCard,
  tags: ['autodocs'],
  decorators: [
    withFilm(),
    (Story) => (
      <div className="w-80 bg-panel">
        <Story />
      </div>
    ),
  ],
  args: { passage: passage!, offset: 0, hasSuggestion: false },
} satisfies Meta<typeof PassageCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { current: 5, marked: { first: 1, last: 3 } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('a')).toHaveAttribute('aria-current');
    await expect(canvas.getByText('lost')).toHaveAttribute('data-marked');
  },
};

export const WithSuggestion: Story = {
  args: { hasSuggestion: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Eddy')).toBeVisible();
  },
};

export const Silent: Story = {
  args: { passage: { ...passage!, words: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Nobody speaks here.')).toBeVisible();
  },
};

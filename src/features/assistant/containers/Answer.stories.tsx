import { expect } from 'storybook/test';

import { conversation, withFilm } from '#stories';

import { Answer } from './Answer';

import type { Meta, StoryObj } from '@storybook/react-vite';

const [, answer] = conversation.entries;

const meta = {
  title: 'Features/Assistant/Answer',
  component: Answer,
  tags: ['autodocs'],
  decorators: [
    withFilm((store) => {
      store.setState({ talk: conversation });
    }),
  ],
  args: { entry: answer! },
} satisfies Meta<typeof Answer>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const read = canvas.getByText('Read the film');

    await expect(read).not.toBeVisible();
    await userEvent.click(canvas.getByText('2 steps'));
    await expect(read).toBeVisible();
    await expect(canvas.getAllByRole('article')).toHaveLength(
      answer!.suggestions.length,
    );
  },
};

export const Stopped: Story = {
  args: {
    entry: {
      ...answer!,
      text: '',
      problem: 'Stopped.',
      steps: answer!.steps.slice(0, 1),
      suggestions: [],
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('1 step')).toBeVisible();
    await expect(canvas.getByText('Stopped.')).toBeVisible();
  },
};

export const OnlyWords: Story = {
  args: { entry: { ...answer!, steps: [], suggestions: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^The first sentence/)).toBeVisible();
    await expect(canvas.queryByText(/step/)).toBeNull();
  },
};

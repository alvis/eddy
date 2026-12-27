import { expect } from 'storybook/test';

import { conversation, opened, withFilm } from '#stories';

import { Offer } from './Offer';

import type { Meta, StoryObj } from '@storybook/react-vite';

const [change, zoom, cut] = conversation.entries[1]!.suggestions;

const meta = {
  title: 'Features/Assistant/Offer',
  component: Offer,
  tags: ['autodocs'],
  decorators: [
    withFilm((store) => {
      store.setState({ talk: conversation });
    }),
  ],
  args: { suggestion: change! },
} satisfies Meta<typeof Offer>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * finds a suggestion as the conversation holds it now
 * @param id suggestion to find
 * @returns its state
 */
const getState = (id: string): string | undefined =>
  opened.store
    .getState()
    .talk.entries.flatMap(({ suggestions }) => suggestions)
    .find((suggestion) => suggestion.id === id)?.state;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Accept' }));
    await expect(getState('suggestion-1')).toBe('accepted');
    await expect(
      opened.store.getState().history.film.lines.map(({ text }) => text),
    ).toEqual(['I lost a morning every week.']);
  },
};

export const Place: Story = {
  args: { suggestion: cut! },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^Go to/ }));
    await expect(opened.store.getState()).toMatchObject({
      suggestion: 'suggestion-3',
      frame: 300,
    });
    await userEvent.click(canvas.getByRole('button', { name: 'Play it' }));
    await expect(canvas.getByRole('button', { name: 'Stop' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Decline' }));
    await expect(getState('suggestion-3')).toBe('declined');
  },
};

export const Accepted: Story = {
  args: { suggestion: { ...zoom!, state: 'accepted' } },
  play: async ({ canvas, userEvent }) => {
    const { acceptSuggestion } = opened.store.getState();

    // it can be taken back while it is the last step
    await expect(canvas.queryByRole('button', { name: 'Undo' })).toBeNull();
    acceptSuggestion('suggestion-2');
    await userEvent.click(await canvas.findByRole('button', { name: 'Undo' }));
    await expect(getState('suggestion-2')).toBe('waiting');
  },
};

export const Declined: Story = {
  args: { suggestion: { ...zoom!, state: 'declined' } },
  play: async ({ canvas, userEvent }) => {
    opened.store.getState().declineSuggestion('suggestion-2');
    await userEvent.click(canvas.getByRole('button', { name: 'Undo' }));
    await expect(getState('suggestion-2')).toBe('waiting');
  },
};

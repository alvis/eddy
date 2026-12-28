import { expect, fn } from 'storybook/test';

import { opened, withFilm } from '#stories';

import { Helpers } from './Helpers';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/Helpers',
  component: Helpers,
  tags: ['autodocs'],
} satisfies Meta<typeof Helpers>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  decorators: [withFilm()],
  play: async ({ canvas, userEvent }) => {
    const cut = canvas.getByRole('button', { name: 'Cut the pauses' });

    await expect(cut).toBeEnabled();
    await userEvent.click(cut);
  },
};

export const FillerWords: Story = {
  decorators: [withFilm()],
  play: async ({ canvas, userEvent }) => {
    const cut = canvas.getByRole('button', { name: 'Cut the filler words' });

    await expect(canvas.getByText(/has 1 of them/)).toBeVisible();
    await userEvent.click(cut);
    await expect(canvas.getByText(/has none now/)).toBeVisible();
    await expect(cut).toBeDisabled();
  },
};

export const AskingEddy: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ ask: fn(), isAssistantOpen: false });
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Make a first cut' }),
    );

    const { ask, isAssistantOpen } = opened.store.getState();

    await expect(ask).toHaveBeenCalledWith(
      expect.stringMatching(/^Make a first cut/),
    );
    await expect(isAssistantOpen).toBe(true);
  },
};

export const StillListening: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ levels: {} });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Cut the pauses' }),
    ).toBeDisabled();
  },
};

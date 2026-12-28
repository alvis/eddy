import { expect } from 'storybook/test';

import { withFilm } from '../.stories.fixtures';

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

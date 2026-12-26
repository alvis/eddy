import { expect, fn } from 'storybook/test';

import { createFilm, startHistory } from '#film';

import { withFilm } from '../.stories.fixtures';

import { TopBar } from './TopBar';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/TopBar',
  component: TopBar,
  tags: ['autodocs'],
  args: { onLeave: fn() },
} satisfies Meta<typeof TopBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  decorators: [withFilm()],
  play: async ({ args, canvas, userEvent }) => {
    const name = canvas.getByLabelText('Name of the film');

    await userEvent.click(canvas.getByRole('button', { name: 'All films' }));
    await expect(args.onLeave).toHaveBeenCalledOnce();

    await userEvent.type(name, '{Enter}');
    await userEvent.clear(name);
    await userEvent.type(name, 'Slot in a minute{Enter}');
    await expect(canvas.getByLabelText('Name of the film')).toHaveValue(
      'Slot in a minute',
    );
    await expect(
      canvas.getByRole('button', { current: 'page' }),
    ).toHaveTextContent('Edit');

    const run = canvas.getByRole('button', { name: 'Export' });

    await userEvent.click(run);
    await expect(run).toBeDisabled();
  },
};

export const Empty: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ history: startHistory(createFilm('Empty')) });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Export' })).toBeDisabled();
  },
};

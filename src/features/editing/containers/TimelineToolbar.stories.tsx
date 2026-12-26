import { expect, fireEvent } from 'storybook/test';

import { createFilm, startHistory } from '#film';

import { withFilm } from '../.stories.fixtures';

import { TimelineToolbar } from './TimelineToolbar';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** frame in the first clip */
const INSIDE_FIRST_CLIP = 60;

const meta = {
  title: 'Features/Editing/TimelineToolbar',
  component: TimelineToolbar,
  tags: ['autodocs'],
} satisfies Meta<typeof TimelineToolbar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  decorators: [
    withFilm(({ getState }) => {
      getState().seek(INSIDE_FIRST_CLIP);
      getState().select({ kind: 'clip', id: 'clip-3' });
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    const status = canvas.getByRole('status');
    const zoom = canvas.getByRole('slider', { name: 'Zoom' });

    await expect(status).toHaveTextContent('No changes yet in this visit');
    await userEvent.click(canvas.getByRole('button', { name: /^Split/ }));
    await expect(status).toHaveTextContent('Split a clip');
    await userEvent.click(canvas.getByRole('button', { name: /^Remove/ }));
    await expect(status).toHaveTextContent('Removed a clip');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Undo: Removed a clip' }),
    );
    await userEvent.click(
      canvas.getByRole('button', { name: 'Redo: Removed a clip' }),
    );
    await userEvent.selectOptions(
      canvas.getByRole('combobox', { name: 'Add a layer' }),
      'Room sound',
    );
    await expect(status).toHaveTextContent('Added the layer Room sound');

    await fireEvent.change(zoom, { target: { value: '4' } });
    await expect(zoom).toHaveValue('4');
    await userEvent.click(canvas.getByRole('button', { name: 'Show all' }));
    await expect(zoom).not.toHaveValue('4');
  },
};

export const Empty: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ history: startHistory(createFilm('Empty')) });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: /^Split/ })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Redo' })).toBeDisabled();
  },
};

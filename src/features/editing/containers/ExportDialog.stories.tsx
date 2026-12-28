import { expect, fn } from 'storybook/test';

import { withFilm } from '../.stories.fixtures';

import { ExportDialog } from './ExportDialog';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/ExportDialog',
  component: ExportDialog,
  tags: ['autodocs'],
  args: { onShowFile: fn() },
} satisfies Meta<typeof ExportDialog>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Running: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ exporting: { status: 'running', share: 0.426 } });
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    const dialog = canvas.getByRole('dialog');

    await expect(dialog).toHaveTextContent('42% done');
    // Escape would hide an export that goes on
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    await expect(dialog).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Stop' }));
    await expect(dialog).not.toBeVisible();
  },
};

export const Done: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({
        exporting: { status: 'done', path: '/films/Slot launch film.mp4' },
      });
    }),
  ],
  play: async ({ args, canvas, userEvent }) => {
    const dialog = canvas.getByRole('dialog', { name: 'Your film is ready' });

    await userEvent.click(
      canvas.getByRole('button', { name: 'Show in Finder' }),
    );
    await expect(args.onShowFile).toHaveBeenCalledWith(
      '/films/Slot launch film.mp4',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Close' }));
    await expect(dialog).not.toBeVisible();
  },
};

export const Failed: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({
        exporting: { status: 'failed', reason: 'There is no room left.' },
      });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByText('There is no room left.')).toBeVisible();
  },
};

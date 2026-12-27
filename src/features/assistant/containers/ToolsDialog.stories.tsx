import { expect, fn, waitFor, within } from 'storybook/test';

import { opened, withFilm } from '#stories';

import { ToolsDialog } from './ToolsDialog';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Assistant/ToolsDialog',
  component: ToolsDialog,
  tags: ['autodocs'],
  decorators: [
    withFilm((store) => {
      store.setState({
        accounts: [
          { service: 'openai', isConnected: true },
          { service: 'claude', isConnected: false },
        ],
      });
    }),
  ],
  args: { onClose: fn() },
} satisfies Meta<typeof ToolsDialog>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const { bridge } = opened.store.getState();
    const zoom = canvas.getByRole('group', { name: 'Zoom in' });
    const watch = canvas.getByRole('group', { name: 'Read the film' });

    await expect(
      within(zoom).getByRole('button', { name: 'Asks' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      within(watch).queryByRole('button', { name: 'Asks' }),
    ).toBeNull();
    await userEvent.click(
      within(zoom).getByRole('button', { name: 'Does it' }),
    );
    await expect(bridge.savePreferences).toHaveBeenCalledWith({
      tools: { add_zoom: 'does' },
    });

    await expect(canvas.getByText('Not connected')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Disconnect' }));
    await expect(bridge.disconnectAccount).toHaveBeenCalledWith('openai');

    await userEvent.click(canvas.getByRole('button', { name: 'Close' }));
    await waitFor(async () => expect(args.onClose).toHaveBeenCalledOnce());
  },
};

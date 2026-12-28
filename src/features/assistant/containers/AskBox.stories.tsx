import { expect, fn } from 'storybook/test';

import { opened, withFilm } from '#stories';

import { AskBox } from './AskBox';

import type { Meta, StoryObj } from '@storybook/react-vite';

const ask = fn();

const meta = {
  title: 'Features/Assistant/AskBox',
  component: AskBox,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-[340px] bg-panel">
        <Story />
      </div>
    ),
    withFilm((store) => {
      store.setState({ ask });
    }),
  ],
} satisfies Meta<typeof AskBox>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'First cut' }));
    await expect(ask).toHaveBeenLastCalledWith(
      expect.stringContaining('first cut'),
      undefined,
    );
    await userEvent.type(canvas.getByLabelText('Ask Eddy'), 'Hello{Enter}');
    await expect(ask).toHaveBeenLastCalledWith('Hello', undefined);
  },
};

export const AboutAClip: Story = {
  play: async ({ canvas, userEvent }) => {
    const { select } = opened.store.getState();

    select({ kind: 'clip', id: 'clip-1' });
    await expect(await canvas.findByText('About: Clip 1')).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Make this shorter' }),
    );
    await expect(ask).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ label: 'Clip 1' }),
    );

    await userEvent.click(
      canvas.getByRole('button', { name: 'Ask about the whole film' }),
    );
    await expect(canvas.queryByText(/^About/)).toBeNull();
    await expect(
      canvas.getByRole('button', { name: 'First cut' }),
    ).toBeVisible();

    // it asks about the next thing again
    select({ kind: 'clip', id: 'clip-2' });
    await expect(await canvas.findByText('About: Clip 2')).toBeVisible();
  },
};

export const Writing: Story = {
  decorators: [
    withFilm((store) => {
      store.getState().edit([{ type: 'addLines', lines: [{ text: 'Hi.' }] }]);
      store.setState({ workspace: 'write', ask });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'What is missing?' }),
    ).toBeVisible();
    opened.store.setState({ line: 'line-1' });
    await expect(await canvas.findByText('About: Line 1')).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'More like me' }),
    ).toBeVisible();
  },
};

export const NotConnected: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ accounts: [{ service: 'claude', isConnected: false }] });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'First cut' }),
    ).toBeDisabled();
  },
};

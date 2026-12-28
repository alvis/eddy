import { expect } from 'storybook/test';

import { conversation, opened, withFilm } from '#stories';

import { Conversation } from './Conversation';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Assistant/Conversation',
  component: Conversation,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="flex h-[640px] w-[340px] flex-col bg-panel">
        <Story />
      </div>
    ),
    withFilm((store) => {
      store.setState({ talk: conversation });
    }),
  ],
} satisfies Meta<typeof Conversation>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('About: Clip 1')).toBeVisible();
    // the end is in view without scrolling
    await expect(
      canvas.getByRole('article', { name: /^Suggestion 3/ }),
    ).toBeVisible();
  },
};

export const Working: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ talk: conversation, thought: '' });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Working');
    // what is suggested so far can be decided already
    await expect(
      canvas.getByRole('article', { name: /^Suggestion 1/ }),
    ).toBeVisible();
  },
};

export const NotConnected: Story = {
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
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText(/^Eddy reads the film/)).toBeVisible();
    await userEvent.type(canvas.getByLabelText('Key'), 'secret{Enter}');
    await expect(
      opened.store.getState().bridge.connectAccount,
    ).toHaveBeenCalledWith('claude', 'secret');
    // the desktop side of this story says that it is connected now
    await expect(canvas.queryByRole('form')).toBeNull();
  },
};

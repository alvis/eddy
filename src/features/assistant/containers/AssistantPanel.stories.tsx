import { expect, waitFor } from 'storybook/test';

import { conversation, opened, withFilm } from '#stories';

import { AssistantPanel } from './AssistantPanel';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Assistant/AssistantPanel',
  component: AssistantPanel,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="flex h-[814px] justify-end">
        <Story />
      </div>
    ),
    withFilm((store) => {
      store.setState({ talk: conversation });
    }),
  ],
} satisfies Meta<typeof AssistantPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('3 suggestions wait')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Tools' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Close' }));
    await waitFor(async () => expect(canvas.queryByRole('dialog')).toBeNull());

    opened.store.getState().declineSuggestion('suggestion-1');
    opened.store.getState().declineSuggestion('suggestion-2');
    await expect(await canvas.findByText('1 suggestion waits')).toBeVisible();

    await userEvent.click(
      canvas.getByRole('button', { name: 'Start a new conversation' }),
    );
    await waitFor(async () => expect(canvas.queryByRole('article')).toBeNull());
    await expect(
      canvas.queryByRole('button', { name: 'Start a new conversation' }),
    ).toBeNull();
  },
};

export const Working: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ talk: conversation, thought: '' });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByText('works for you')).toBeVisible();
  },
};

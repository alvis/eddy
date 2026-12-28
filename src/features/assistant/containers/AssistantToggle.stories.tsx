import { expect } from 'storybook/test';

import { conversation, opened, withFilm } from '#stories';

import { AssistantToggle } from './AssistantToggle';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Assistant/AssistantToggle',
  component: AssistantToggle,
  tags: ['autodocs'],
  decorators: [
    withFilm((store) => {
      store.setState({ talk: conversation });
    }),
  ],
} satisfies Meta<typeof AssistantToggle>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole('button', {
      name: 'Eddy 3 suggestions wait',
    });

    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(opened.store.getState().isAssistantOpen).toBe(false);
  },
};

export const NothingWaits: Story = {
  decorators: [withFilm()],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button')).toHaveTextContent(/^Eddy$/);
  },
};

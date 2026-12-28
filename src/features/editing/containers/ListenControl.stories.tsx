import { expect } from 'storybook/test';

import { opened, picture, screen, talk, withFilm } from '#stories';

import { ListenControl } from './ListenControl';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/ListenControl',
  component: ListenControl,
  tags: ['autodocs'],
  decorators: [withFilm()],
  args: { source: screen },
} satisfies Meta<typeof ListenControl>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Listen, about $0.06' }),
    );
    await expect(
      opened.store.getState().bridge.transcribe,
    ).toHaveBeenCalledOnce();
  },
};

export const Listening: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ listening: { [screen.key]: 0.43 } });
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Listening, 43%',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Stop' }));
    await expect(canvas.getByRole('button', { name: /^Listen/ })).toBeVisible();
  },
};

export const LoadingTheModel: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ listening: { [screen.key]: 0.9 }, wordModel: 0.4 });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Loading the word finder once, 40%',
    );
  },
};

export const Picture: Story = {
  args: { source: picture },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: 'Look at it, about $0.01' }),
    ).toBeVisible();
  },
};

export const NotConnected: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ accounts: [], isAssistantOpen: false });
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    // the accounts are connected beside Eddy
    await userEvent.click(canvas.getByRole('button'));
    await expect(opened.store.getState().isAssistantOpen).toBe(true);
  },
};

export const Finished: Story = {
  args: { source: talk },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

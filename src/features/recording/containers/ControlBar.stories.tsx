import { expect } from 'storybook/test';

import { createFilm } from '#film';
import { withFilm } from '#stories';

import { createStream, ROOM, VOICE, withDesk } from '../.stories.fixtures';
import { readSettings } from '../stores/settings';

import { ControlBar } from './ControlBar';

import type { Meta, StoryObj } from '@storybook/react-vite';

const { settings } = readSettings();

const stream = createStream();

const meta = {
  title: 'Features/Recording/ControlBar',
  component: ControlBar,
  tags: ['autodocs'],
  decorators: [withFilm()],
} satisfies Meta<typeof ControlBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Ready: Story = {
  decorators: [withDesk({ stream, moments: [ROOM, VOICE], verdict: 'good' })],
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByText('The clip before it plays first'),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
    await expect(
      await canvas.findByRole('button', { name: 'Start now' }),
    ).toBeEnabled();
    await expect(canvas.getByText('Space starts now')).toBeVisible();
  },
};

export const Waiting: Story = {
  decorators: [withDesk({ stream, screen: { name: 'Slot' } })],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Record' })).toBeDisabled();
    await expect(canvas.getByText('Opening the screen')).toBeVisible();
  },
};

export const Recording: Story = {
  decorators: [withDesk({ stream, phase: 'read', seconds: 64.27 })],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('timer')).toHaveTextContent('1:04.2');
    await expect(canvas.getByRole('button', { name: 'Stop' })).toBeEnabled();
  },
};

export const Talk: Story = {
  decorators: [
    withDesk({ stream, settings: { ...settings, kind: 'talk', countdown: 0 } }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Starts at once')).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'Start the text' }),
    ).toBeEnabled();
  },
};

export const FirstClip: Story = {
  decorators: [withDesk({ stream }, undefined, createFilm('Empty'))],
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Starts after 3 seconds')).toBeVisible();
  },
};

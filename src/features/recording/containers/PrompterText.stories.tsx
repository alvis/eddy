import { expect } from 'storybook/test';

import { withFilm } from '#stories';

import { withDesk } from '../.stories.fixtures';
import { readSettings } from '../stores/settings';

import { PrompterText } from './PrompterText';

import type { Meta, StoryObj } from '@storybook/react-vite';

const { settings } = readSettings();

const meta = {
  title: 'Features/Recording/PrompterText',
  component: PrompterText,
  tags: ['autodocs'],
  decorators: [withFilm()],
  args: { rows: 3 },
} satisfies Meta<typeof PrompterText>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Words: Story = {
  decorators: [
    withDesk(),
    withFilm(({ getState }) => {
      getState().openWorkspace('record', 'line-1');
    }),
  ],
  play: async ({ canvas }) => {
    const text = canvas.getByRole('group', { name: 'Text to read' });

    await expect(text).toHaveTextContent(/^Every week, I used to lose/);
    await expect(canvas.getByText(/^Now I send one link/)).toBeVisible();
  },
};

export const Points: Story = {
  decorators: [withDesk({ settings: { ...settings, hasPoints: true } })],
  play: async ({ canvas }) => {
    const text = canvas.getByRole('group', { name: 'Text to read' });

    await expect(text).toHaveTextContent('one linkthey pick the time');
  },
};

export const PointsOfALineWithoutAny: Story = {
  decorators: [
    withDesk({ settings: { ...settings, hasPoints: true } }),
    withFilm(({ getState }) => {
      getState().openWorkspace('record', 'line-4');
    }),
  ],
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('group', { name: 'Text to read' }),
    ).toHaveTextContent('It is free for small teams.');
  },
};

export const WholeScript: Story = {
  args: { rows: 8 },
  decorators: [withDesk({ settings: { ...settings, kind: 'talk' } })],
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('group', { name: 'Text to read' }),
    ).toHaveTextContent(/^Every week.*eleven messages.*small teams\.$/);
    await expect(canvas.queryByText('Next')).toBeNull();
  },
};

export const Read: Story = {
  decorators: [withDesk({ phase: 'review', position: 4 })],
};

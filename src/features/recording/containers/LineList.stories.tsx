import { expect } from 'storybook/test';

import { createFilm } from '#film';
import { withFilm } from '#stories';

import { withDesk } from '../.stories.fixtures';

import { LineList } from './LineList';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Recording/LineList',
  component: LineList,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="flex h-[560px]">
        <Story />
      </div>
    ),
    withDesk(),
    withFilm(),
  ],
} satisfies Meta<typeof LineList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('1 to record')).toBeVisible();

    // the first line without a take comes first
    await expect(
      canvas.getByRole('button', { name: /^Line 3/ }),
    ).toHaveAttribute('aria-current', 'true');
    await userEvent.click(canvas.getByRole('button', { name: /^Line 1/ }));
    await expect(
      canvas.getByRole('button', { name: /^Line 1/ }),
    ).toHaveAttribute('aria-current', 'true');
  },
};

export const ChangedWords: Story = {
  play: async ({ canvas, userEvent }) => {
    const change = async (): Promise<void> =>
      userEvent.click(canvas.getByRole('button', { name: 'Change the words' }));

    await change();
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await change();

    const words = canvas.getByRole('textbox', { name: 'Words' });

    await userEvent.clear(words);
    await userEvent.type(words, 'Now I send one link.');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(canvas.getByText('Now I send one link.')).toBeVisible();
    await change();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove the line' }),
    );
    await expect(canvas.queryByText('Now I send one link.')).toBeNull();
    await expect(canvas.getByText('All recorded')).toBeVisible();
  },
};

export const PastedScript: Story = {
  decorators: [withDesk({}, undefined, createFilm('Empty'))],
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByRole('textbox', { name: 'New lines' });

    await expect(field).toHaveAttribute(
      'placeholder',
      'Paste your script. Every paragraph becomes a line.',
    );
    await userEvent.type(field, 'Hello.');
    await expect(
      canvas.getByRole('button', { name: 'Add the line' }),
    ).toBeEnabled();
    await userEvent.type(field, '\n\n Now it is easy.\nTry it.');
    await userEvent.click(canvas.getByRole('button', { name: 'Add 3 lines' }));
    await expect(canvas.getByText('3 to record')).toBeVisible();
    await expect(canvas.getByText('Now it is easy.')).toBeVisible();
    await expect(field).toHaveValue('');
  },
};

export const WhileRecording: Story = {
  decorators: [withDesk({ phase: 'read' })],
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('button', { name: /^Line 1/ }),
    ).toBeDisabled();
    await expect(canvas.getByRole('button', { name: /^Line 3/ })).toBeEnabled();
  },
};

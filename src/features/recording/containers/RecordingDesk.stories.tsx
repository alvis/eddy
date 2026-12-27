import { expect, fireEvent } from 'storybook/test';

import { withFilm } from '#stories';

import { createStream, studioCalls, withDesk } from '../.stories.fixtures';
import { readSettings } from '../stores/settings';

import { RecordingDesk } from './RecordingDesk';

import type { Meta, StoryObj } from '@storybook/react-vite';

const { settings } = readSettings();

const meta = {
  title: 'Features/Recording/RecordingDesk',
  component: RecordingDesk,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="h-[780px] w-[1512px]">
        <Story />
      </div>
    ),
    withDesk({
      stream: createStream(),
      settings: { ...settings, countdown: 0, kind: 'talk' },
    }),
    withFilm(undefined, studioCalls),
  ],
} satisfies Meta<typeof RecordingDesk>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Keys: Story = {
  play: async ({ canvas, userEvent }) => {
    const current = async (line: string): Promise<void> => {
      await expect(
        canvas.getByRole('button', { name: new RegExp(`^${line}`) }),
      ).toHaveAttribute('aria-current', 'true');
    };

    await current('Line 3');
    await userEvent.keyboard('{ArrowUp}{ArrowLeft}');
    await current('Line 1');
    // there is no line before the first one
    await userEvent.keyboard('{ArrowUp}{ArrowDown}');
    await current('Line 2');
    await userEvent.keyboard('e');
    await expect(canvas.getByRole('textbox', { name: 'Words' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');

    await userEvent.keyboard(' ');
    await canvas.findByRole('button', { name: 'Stop' });
    // a key that stays down starts it only once
    await fireEvent.keyDown(document.body, { key: ' ', repeat: true });
    await userEvent.keyboard('{ArrowRight}{ArrowDown}{ArrowLeft}');
    await expect(canvas.getByText('used')).toBeVisible();
    // a shortcut of the system is left alone
    await userEvent.keyboard('{Meta>}e{/Meta}');
    await expect(canvas.queryByRole('textbox', { name: 'Words' })).toBeNull();
    await userEvent.keyboard('{Escape}');
    await expect(
      canvas.getByRole('button', { name: 'Start the text' }),
    ).toBeEnabled();
  },
};

export const KeyForKeeping: Story = {
  decorators: [
    withDesk({
      phase: 'review',
      remarks: ['3.0 s.'],
      saved: { source: 'source-1', in: 0, out: 90 },
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByRole('region', { name: 'Your take' }),
    ).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect(
      canvas.queryByRole('region', { name: 'Your take' }),
    ).toBeNull();
  },
};

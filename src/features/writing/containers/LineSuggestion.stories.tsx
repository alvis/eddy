import { expect } from 'storybook/test';

import { conversation, opened, SCRIPT_EDITS, withFilm } from '#stories';

import { LineSuggestion } from './LineSuggestion';

import type { Meta, StoryObj } from '@storybook/react-vite';

const [, answer] = conversation.entries;

const meta = {
  title: 'Features/Writing/LineSuggestion',
  component: LineSuggestion,
  tags: ['autodocs'],
  decorators: [
    withFilm((store) => {
      store.getState().edit(SCRIPT_EDITS);
      store.setState({
        talk: {
          ...conversation,
          entries: [
            {
              ...answer!,
              suggestions: [
                {
                  id: 'suggestion-1',
                  number: 1,
                  title: 'Change line 3',
                  reason: 'It says what it does.',
                  tool: 'change_line',
                  input: {
                    reason: 'It says what it does.',
                    line: 'line-3',
                    new_text: 'So we built an app that finds the time.',
                  },
                  before: 'Then we built Slot.',
                  after: 'So we built an app that finds the time.',
                  state: 'waiting',
                },
                {
                  id: 'suggestion-2',
                  number: 2,
                  title: 'Move line 2',
                  reason: 'It is the answer to the problem.',
                  tool: 'move_line',
                  input: {
                    reason: 'It is the answer to the problem.',
                    line: 'line-2',
                    after: 'line-3',
                  },
                  state: 'waiting',
                },
              ],
            },
          ],
        },
      });
    }),
  ],
  args: { line: 'line-3' },
} satisfies Meta<typeof LineSuggestion>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: /finds the time/ }),
    );
    await expect(opened.store.getState().suggestion).toBe('suggestion-1');
  },
};

export const WithoutWords: Story = {
  args: { line: 'line-2' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button')).toHaveTextContent('Move line 2');
  },
};

export const Nothing: Story = {
  args: { line: 'line-1' },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

import { expect, fn, waitFor } from 'storybook/test';

import { conversation, opened, withFilm } from '#stories';

import { SuggestionFlags } from './SuggestionFlags';

import type { Meta, StoryObj } from '@storybook/react-vite';

const onPointerDown = fn();

const meta = {
  title: 'Features/Editing/SuggestionFlags',
  component: SuggestionFlags,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="relative h-6 bg-panel" onPointerDown={onPointerDown}>
        <Story />
      </div>
    ),
    withFilm((store) => {
      store.setState({ talk: conversation, isAssistantOpen: false });
    }),
  ],
  args: { pixelsPerFrame: 1 },
} satisfies Meta<typeof SuggestionFlags>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const flag = canvas.getByRole('button', { name: 'Suggestion 2: Zoom in' });

    await expect(flag).toHaveStyle({ left: '150px' });
    await userEvent.click(flag);
    await expect(onPointerDown).not.toHaveBeenCalled();
    await expect(opened.store.getState()).toMatchObject({
      suggestion: 'suggestion-2',
      isAssistantOpen: true,
      frame: 150,
    });
  },
};

export const Outdated: Story = {
  play: async ({ canvas }) => {
    // the words of two suggestions are not in the film any more
    opened.store.getState().edit([{ type: 'removeClip', clip: 'clip-1' }]);
    opened.store.getState().edit([{ type: 'removeClip', clip: 'clip-3' }]);
    await waitFor(async () =>
      expect(canvas.getAllByRole('button')).toHaveLength(1),
    );
  },
};

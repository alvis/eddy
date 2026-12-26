import { expect } from 'storybook/test';

import { withFilm } from '../.stories.fixtures';

import { Bench } from './Bench';

import type { Meta, StoryObj } from '@storybook/react-vite';

import type { Selection } from '../stores/state';

const meta = {
  title: 'Features/Editing/Bench',
  component: Bench,
  tags: ['autodocs'],
} satisfies Meta<typeof Bench>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * shows the bench for one thing
 * @param selection thing that is selected
 * @param title title that is expected
 * @returns story
 */
function showSelected(selection: Selection, title: string): Story {
  return {
    decorators: [
      withFilm(({ getState }) => {
        getState().select(selection);
      }),
    ],
    play: async ({ canvas }) => {
      await expect(canvas.getByRole('heading')).toHaveTextContent(title);
    },
  };
}

export const Empty: Story = {
  decorators: [withFilm()],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading')).toHaveTextContent(
      'Nothing selected',
    );
  },
};

export const Clip = showSelected({ kind: 'clip', id: 'clip-2' }, 'Clip 2');

export const Transition = showSelected(
  { kind: 'join', id: 'clip-2' },
  'Transition from clip 1 to clip 2',
);

export const Screen = showSelected(
  { kind: 'piece', id: 'piece-1' },
  'On Screen',
);

export const Layer = showSelected(
  { kind: 'track', id: 'music-1' },
  'Layer Music',
);

export const Zoom = showSelected({ kind: 'zoom', id: 'zoom-1' }, 'Zoom');

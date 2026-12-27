import { expect } from 'storybook/test';

import { talk, withFilm } from '#stories';

import { Bench } from './Bench';

import type { Meta, StoryObj } from '@storybook/react-vite';

import type { Selection } from '#session';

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

export const Line: Story = {
  decorators: [
    withFilm(({ getState }) => {
      getState().edit([
        { type: 'addLines', lines: [{ text: 'Every week I lost a morning.' }] },
        {
          type: 'addTake',
          take: { line: 'line-1', source: talk.id, in: 0, out: 150 },
        },
      ]);
      getState().select({ kind: 'clip', id: 'clip-1' });
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByText('Every week I lost a morning.'),
    ).toBeVisible();
    await expect(canvas.getByRole('button', { name: /Take 1/ })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Clip' }));
    await expect(
      canvas.getByRole('button', { name: 'Add a zoom' }),
    ).toBeVisible();
  },
};

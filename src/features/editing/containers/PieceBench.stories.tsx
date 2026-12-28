import { expect, fireEvent } from 'storybook/test';

import { withFilm } from '../.stories.fixtures';

import { PieceBench } from './PieceBench';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/PieceBench',
  component: PieceBench,
  tags: ['autodocs'],
  decorators: [
    withFilm(({ getState }) => {
      const { addToFilm } = getState();

      addToFilm('source-4', { track: 'screen-1' });
      addToFilm('source-3', { track: 'effect-1' });
    }),
  ],
  args: { id: 'piece-1' },
} satisfies Meta<typeof PieceBench>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Screen: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Left half' }));
    await expect(
      canvas.getByRole('button', { pressed: true }),
    ).toHaveTextContent('Left half');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Turn its sound on' }),
    );
    await expect(canvas.getByRole('slider', { name: /Level/ })).toHaveValue(
      '0',
    );
    await userEvent.click(
      canvas.getByRole('button', { name: 'Turn its sound off' }),
    );
    await expect(canvas.queryByRole('slider')).toBeNull();
  },
};

export const Sound: Story = {
  args: { id: 'piece-2' },
  play: async ({ canvas }) => {
    const level = canvas.getByRole('slider', { name: /Level/ });
    const fade = canvas.getByRole('slider', { name: /Fade out/ });

    await fireEvent.change(level, { target: { value: '-24' } });
    await fireEvent.pointerUp(level);
    await fireEvent.change(fade, { target: { value: '60' } });
    await fireEvent.pointerUp(fade);
    await expect(level).toHaveAttribute('aria-valuetext', '-24 dB');
    await expect(fade).toHaveAttribute('aria-valuetext', '2.0 s');
  },
};

export const StillPicture: Story = {
  args: { id: 'piece-3' },
  play: async ({ canvas }) => {
    // it has no sound, and fills the picture unless told otherwise
    await expect(canvas.queryByRole('button', { name: /sound/ })).toBeNull();
    await expect(
      canvas.getByRole('button', { pressed: true }),
    ).toHaveTextContent('Whole picture');
  },
};

export const NewSound: Story = { args: { id: 'piece-4' } };

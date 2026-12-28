import { expect, fn } from 'storybook/test';

import { FilmList } from './FilmList';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Films/FilmList',
  component: FilmList,
  tags: ['autodocs'],
  args: {
    films: [
      {
        id: 'Slot launch film',
        name: 'Slot launch film',
        seconds: 64.6,
        changedAt: Date.parse('2026-12-26'),
        cover: '1111222233334444',
      },
      {
        id: 'Weekly update',
        name: 'Weekly update',
        seconds: 0,
        changedAt: Date.parse('2026-12-24'),
      },
    ],
    onOpen: fn(),
    onCreate: fn(),
  },
} satisfies Meta<typeof FilmList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    const film = canvas.getByRole('button', { name: /Slot launch film/ });

    await expect(film).toHaveTextContent('1:05');
    await userEvent.click(film);
    await expect(args.onOpen).toHaveBeenCalledWith('Slot launch film');
  },
};

export const Empty: Story = {
  args: { films: [] },
  play: async ({ args, canvas, userEvent }) => {
    const create = canvas.getByRole('button', { name: 'New film' });

    await expect(create).toBeDisabled();
    await userEvent.type(
      canvas.getByLabelText('What are you making?'),
      ' Demo {Enter}',
    );
    await expect(args.onCreate).toHaveBeenCalledWith('Demo');
  },
};

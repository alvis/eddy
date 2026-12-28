import { expect } from 'storybook/test';

import { createFilm, startHistory } from '#film';

import { opened, withFilm } from '#stories';

import { NextLine } from './NextLine';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Writing/NextLine',
  component: NextLine,
  tags: ['autodocs'],
  decorators: [
    withFilm((store) => {
      store.setState({ history: startHistory(createFilm('New')) });
    }),
  ],
} satisfies Meta<typeof NextLine>;

export default meta;

type Story = StoryObj<typeof meta>;

const getTexts = (): string[] =>
  opened.store.getState().history.film.lines.map(({ text }) => text);

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByLabelText('Next line');

    await expect(field).toHaveAttribute(
      'placeholder',
      expect.stringContaining('paste a script'),
    );
    await userEvent.type(field, '{Enter}');
    await expect(getTexts()).toEqual([]);
    await userEvent.type(field, 'First.{Enter}Second.');
    await expect(getTexts()).toEqual(['First.']);
    await expect(field).toHaveAttribute('placeholder', 'Write the next line');
    await userEvent.tab();
    await expect(getTexts()).toEqual(['First.', 'Second.']);

    await userEvent.click(field);
    await userEvent.paste('Third.\n\n\n  Fourth.\n');
    await userEvent.keyboard('{Enter}');
    await expect(getTexts().slice(2)).toEqual(['Third.', 'Fourth.']);
    await expect(field).toHaveValue('');
  },
};

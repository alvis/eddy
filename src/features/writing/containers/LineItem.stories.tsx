import { expect, waitFor } from 'storybook/test';

import { useSession } from '#session';

import { opened, SCRIPT_EDITS, withFilm } from '#stories';

import { LineItem } from './LineItem';

import type { Meta, StoryObj } from '@storybook/react-vite';
import type { FC } from 'react';

import type { LineItemProps } from './LineItem';

/**
 * shows the line that is at a position now
 * @param props props of the component
 * @param props.index position in the script
 * @returns rendered element
 */
const CurrentLine: FC<Pick<LineItemProps, 'index'>> = ({ index }) => {
  const line = useSession(({ history }) => history.film.lines[index]);

  return <ol>{line && <LineItem index={index} line={line} />}</ol>;
};

const meta = {
  title: 'Features/Writing/LineItem',
  component: LineItem,
  tags: ['autodocs'],
  decorators: [
    withFilm((store) => {
      store.getState().edit(SCRIPT_EDITS);
      store.setState({ workspace: 'write' });
    }),
  ],
  args: { index: 0, line: { id: 'line-1', text: '' } },
  // the line changes with the film
  render: ({ index }) => <CurrentLine index={index} />,
} satisfies Meta<typeof LineItem>;

export default meta;

type Story = StoryObj<typeof meta>;

const SCRIPT_LENGTH = 3;

const getTexts = (): string[] =>
  opened.store.getState().history.film.lines.map(({ text }) => text);

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByLabelText('Line 1');

    await userEvent.type(field, ' Really.');
    await userEvent.tab();
    await expect(getTexts()[0]).toBe('Every week I lost a morning. Really.');
    await expect(opened.store.getState().line).toBe('line-1');

    // Eddy or an undo can change it as well
    opened.store.getState().undo();
    await waitFor(async () =>
      expect(field).toHaveValue('Every week I lost a morning.'),
    );

    await userEvent.click(
      canvas.getByRole('button', { name: 'Show it in the film at 0:00' }),
    );
    await expect(opened.store.getState()).toMatchObject({
      workspace: 'edit',
      frame: 0,
    });
  },
};

export const OtherWordsRecorded: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText(/You recorded other words/)).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Record it again' }),
    );
    await expect(opened.store.getState()).toMatchObject({
      workspace: 'record',
      line: 'line-1',
    });
  },
};

export const Title: Story = {
  args: { index: 1 },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole('button', { name: 'Begin a scene with this line' }),
    );
    await userEvent.type(
      canvas.getByLabelText('Title of the scene'),
      'The answer{Enter}',
    );
    await expect(opened.store.getState().history.film.lines[1]!.heading).toBe(
      'The answer',
    );

    await userEvent.clear(canvas.getByLabelText('Title of the scene'));
    await userEvent.tab();
    await expect(canvas.queryByLabelText('Title of the scene')).toBeNull();
  },
};

export const Order: Story = {
  args: { index: 1 },
  play: async ({ canvas, userEvent }) => {
    const [first, second, third] = getTexts();

    await userEvent.click(
      canvas.getByRole('button', { name: 'Move the line up' }),
    );
    await expect(getTexts()).toEqual([second, first, third]);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Move the line down' }),
    );
    await expect(getTexts()).toEqual([second, third, first]);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove the line' }),
    );
    await expect(getTexts()).toEqual([second, first]);
  },
};

export const NotRecorded: Story = {
  args: { index: 2 },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
    await expect(opened.store.getState()).toMatchObject({
      workspace: 'record',
      line: 'line-3',
    });

    // nothing is lost when the words go, so the line goes with them
    await userEvent.clear(canvas.getByLabelText('Line 3'));
    await userEvent.keyboard('{Backspace}');
    await expect(getTexts()).toHaveLength(SCRIPT_LENGTH - 1);
    await expect(opened.store.getState().line).toBe('line-2');
  },
};

export const RecordedWithoutWords: Story = {
  play: async ({ canvas, userEvent }) => {
    const field = canvas.getByLabelText('Line 1');

    await userEvent.clear(field);
    await userEvent.tab();
    await expect(field).toHaveValue('Every week I lost a morning.');
    await expect(getTexts()).toHaveLength(SCRIPT_LENGTH);
  },
};

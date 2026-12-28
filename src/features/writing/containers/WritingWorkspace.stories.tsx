import { expect, waitFor } from 'storybook/test';

import { opened, SCRIPT_EDITS, withFilm } from '#stories';

import { WritingWorkspace } from './WritingWorkspace';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Writing/WritingWorkspace',
  component: WritingWorkspace,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="h-[814px]">
        <Story />
      </div>
    ),
    withFilm((store) => {
      store.getState().edit(SCRIPT_EDITS);
      store.setState({ workspace: 'write' });
    }),
  ],
} satisfies Meta<typeof WritingWorkspace>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText(/^3 lines, about 0:/)).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Record the missing line' }),
    );
    await expect(opened.store.getState()).toMatchObject({
      workspace: 'record',
      line: 'line-3',
    });
  },
};

export const Writing: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByLabelText('Line 3'));
    await userEvent.keyboard('{End}{Enter}');

    // the new line takes the focus, and the old one keeps its words
    const added = await canvas.findByLabelText('Line 4');

    await waitFor(async () => expect(added).toHaveFocus());
    await userEvent.keyboard('Try it.');
    await userEvent.tab();
    await expect(
      opened.store.getState().history.film.lines.map(({ text }) => text),
    ).toEqual([
      'Every week I lost a morning.',
      'Slot reads every calendar and offers the three best times.',
      'Then we built Slot.',
      'Try it.',
    ]);
    await expect(
      canvas.getByRole('button', { name: 'Record 2 missing lines' }),
    ).toBeVisible();
  },
};

export const WritingAbove: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByLabelText('Line 1'));
    await userEvent.keyboard('{Home}{Enter}');
    await waitFor(async () =>
      expect(canvas.getByLabelText('Line 1')).toHaveFocus(),
    );
    await userEvent.keyboard('Hello.{Enter}');
    await expect(canvas.getByLabelText('Line 1')).toHaveValue('Hello.');
    await expect(canvas.getByLabelText('Line 3')).toHaveValue(
      'Every week I lost a morning.',
    );
  },
};

export const OneLine: Story = {
  decorators: [
    withFilm((store) => {
      store.getState().edit([{ type: 'addLines', lines: [{ text: 'Hi.' }] }]);
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^1 line, about/)).toBeVisible();
  },
};

export const Empty: Story = {
  decorators: [withFilm()],
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Next line')).toBeVisible();
    await expect(canvas.queryByText(/to say$/)).toBeNull();
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

import { expect } from 'storybook/test';

import { createFilm, startHistory } from '#film';

import { withFilm } from '#stories';

import { EditingWorkspace } from './EditingWorkspace';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/EditingWorkspace',
  component: EditingWorkspace,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [
    withFilm(),
    (Story) => (
      <div className="h-[860px] w-[1512px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof EditingWorkspace>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'AI helpers' }));
    await expect(
      canvas.getByRole('button', { name: 'Cut the pauses' }),
    ).toBeVisible();
  },
};

export const EmptyFilm: Story = {
  decorators: [
    withFilm((store) => {
      store.setState({ history: startHistory(createFilm('Empty')) });
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    // files come first
    await expect(canvas.getByText(/Drop recordings/)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Script' }));
    await expect(canvas.getByText(/reads like a text/)).toBeVisible();
  },
};

export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    const position = canvas.getByLabelText('Position');
    const status = canvas.getByRole('status');
    const press = async (keys: string, expected: string): Promise<void> => {
      await userEvent.keyboard(keys);
      await expect(position).toHaveTextContent(expected);
    };

    await press('{ArrowRight}', '0:00.01');
    await press('{Shift>}{ArrowRight}{/Shift}', '0:00.11');
    await press('{ArrowLeft}', '0:00.10');
    await press('{ArrowDown}', '0:05.00');
    await press('{ArrowUp}', '0:00.00');
    await press('{End}', '0:15.00');
    await press('{Home}', '0:00.00');
    await press('{Shift>}{ArrowRight}{/Shift}s', '0:00.10');
    await expect(status).toHaveTextContent('Split a clip');

    await userEvent.click(canvas.getByRole('button', { name: /^Clip 1,/ }));
    await userEvent.keyboard('{Backspace}');
    await expect(status).toHaveTextContent('Removed a clip');
    await userEvent.click(canvas.getByRole('button', { name: /^Clip 1,/ }));
    await userEvent.keyboard('{Delete}');

    await userEvent.click(canvas.getByRole('button', { name: /^Clip 1,/ }));
    await userEvent.keyboard('{Escape}');
    await expect(canvas.getByText('Nothing selected')).toBeVisible();

    const zoom = canvas.getByRole('slider', { name: 'Zoom' });
    const before = Number(zoom.getAttribute('value'));

    await userEvent.keyboard('+=-');
    await expect(Number(zoom.getAttribute('value'))).toBeGreaterThan(before);
    // keys without a meaning, and copying, are left alone
    await userEvent.keyboard('q{Meta>}c{/Meta}');
  },
};

export const KeyboardInFields: Story = {
  play: async ({ canvas, userEvent }) => {
    const position = canvas.getByLabelText('Position');

    // an arrow moves the slider that has the focus, not the playhead
    canvas.getByRole('slider', { name: 'Zoom' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(position).toHaveTextContent('0:00.00');

    canvas.getByRole('button', { name: 'AI helpers' }).focus();
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('button', { name: 'Play' })).toBeVisible();

    // a clicked button leaves Space to the film, until Tab reaches it again
    const library = canvas.getByRole('button', { name: 'Library' });

    await userEvent.click(library);
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('button', { name: 'Pause' })).toBeVisible();
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('button', { name: 'Play' })).toBeVisible();
    await userEvent.keyboard('{Tab}{Shift>}{Tab}{/Shift} ');
    await expect(library).toHaveFocus();
    await expect(canvas.getByRole('button', { name: 'Play' })).toBeVisible();
  },
};

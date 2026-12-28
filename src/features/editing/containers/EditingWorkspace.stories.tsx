import { expect, fireEvent, fn, waitFor } from 'storybook/test';

import { createBridge, film } from '../.stories.fixtures';

import { EditingWorkspace } from './EditingWorkspace';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/EditingWorkspace',
  component: EditingWorkspace,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="h-[860px] w-[1512px]">
        <Story />
      </div>
    ),
  ],
  args: {
    opened: { id: film.name, film },
    bridge: createBridge(),
    onLeave: fn(),
  },
} satisfies Meta<typeof EditingWorkspace>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'AI helpers' }));
    await expect(
      canvas.getByRole('button', { name: 'Cut the pauses' }),
    ).toBeVisible();

    await userEvent.click(canvas.getByRole('button', { name: 'Export' }));
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Show in Finder' }),
    );
    await expect(args.bridge.showFile).toHaveBeenCalledWith(
      '/films/Slot launch film.mp4',
    );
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
    await userEvent.keyboard('{Meta>}zz{/Meta}');
    await expect(status).toHaveTextContent('Split a clip');
    await userEvent.keyboard('{Control>}{Shift>}Z{/Shift}{/Control}');
    await expect(status).toHaveTextContent('Removed a clip');

    await userEvent.click(canvas.getByRole('button', { name: /^Clip 2,/ }));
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

    await userEvent.type(canvas.getByLabelText('Name of the film'), 's ');
    await expect(canvas.getByRole('status')).toHaveTextContent('No changes');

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

export const DroppedFile: Story = {
  args: {
    bridge: createBridge({
      readFootage: fn(async () => {
        throw new Error('This file has neither picture nor sound.');
      }),
    }),
  },
  play: async ({ args, canvas, userEvent }) => {
    const dataTransfer = new DataTransfer();
    const target = canvas.getByRole('main');

    dataTransfer.items.add(new File([], 'notes.txt'));
    target.dispatchEvent(
      new DragEvent('dragover', { bubbles: true, dataTransfer }),
    );
    target.dispatchEvent(
      new DragEvent('drop', { bubbles: true, dataTransfer }),
    );

    const notice = await canvas.findByText(/neither picture nor sound/);

    await expect(args.bridge.readFootage).toHaveBeenCalledWith(
      '/dropped/notes.txt',
      film.rate,
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Dismiss' }));
    await waitFor(async () => expect(notice).not.toBeInTheDocument());
    await fireEvent.dragEnd(target);
  },
};

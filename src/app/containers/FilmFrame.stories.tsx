import { expect, fireEvent, fn, waitFor } from 'storybook/test';

import { createBridge, film } from '#stories';

import { FilmFrame } from './FilmFrame';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'App/FilmFrame',
  component: FilmFrame,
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
} satisfies Meta<typeof FilmFrame>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Edit' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Export' }));
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Show in Finder' }),
    );
    await expect(args.bridge.showFile).toHaveBeenCalledWith(
      '/films/Slot launch film.mp4',
    );
  },
};

export const Record: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Record' }));

    // the browser of the tests has a camera that shows a ball
    const camera =
      await canvas.findByLabelText<HTMLVideoElement>('Camera picture');
    const [track] = (camera.srcObject as MediaStream).getTracks();

    await userEvent.click(canvas.getByRole('button', { name: 'Edit' }));
    await waitFor(async () => expect(track!.readyState).toBe('ended'));
  },
};

export const Write: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Write' }));
    await userEvent.type(
      canvas.getByLabelText('Next line'),
      'Slot finds the time.{Enter}',
    );
    await expect(canvas.getByLabelText('Line 1')).toHaveValue(
      'Slot finds the time.',
    );
    // Eddy sits beside every screen, until the person needs the room
    await userEvent.click(canvas.getByRole('button', { name: 'Eddy' }));
    await expect(
      canvas.queryByRole('complementary', { name: 'Eddy' }),
    ).toBeNull();
  },
};

export const Undo: Story = {
  play: async ({ canvas, userEvent }) => {
    const status = canvas.getByRole('status');

    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}s');
    await userEvent.click(canvas.getByRole('button', { name: /^Clip 1,/ }));
    await userEvent.keyboard('{Backspace}');
    await userEvent.click(canvas.getByRole('button', { name: /^Clip 1,/ }));
    await userEvent.keyboard('{Delete}');
    await userEvent.keyboard('{Meta>}zz{/Meta}');
    await expect(status).toHaveTextContent('Split a clip');
    await userEvent.keyboard('{Control>}{Shift>}Z{/Shift}{/Control}');
    await expect(status).toHaveTextContent('Removed a clip');
    // copying is left alone, and a field takes back its own words
    await userEvent.keyboard('{Meta>}c{/Meta}');
    await userEvent.type(
      canvas.getByLabelText('Name of the film'),
      '{Meta>}z{/Meta}',
    );
    await expect(status).toHaveTextContent('Removed a clip');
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

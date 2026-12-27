import { expect, fireEvent } from 'storybook/test';

import { applyEdits, createFilm, startHistory } from '#film';

import { film, opened, talk, transcript, withFilm } from '#stories';

import { Script } from './Script';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Features/Editing/Script',
  component: Script,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="flex h-[640px] w-80 bg-panel">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Script>;

export default meta;

type Story = StoryObj<typeof meta>;

/** frame at which `lost` is said */
const LOST_FRAME = 45;

const getMarked = (canvasElement: HTMLElement): string =>
  [...canvasElement.querySelectorAll('[data-marked]')]
    .map(({ textContent }) => textContent)
    .join('')
    .trim();

export const Default: Story = {
  decorators: [withFilm()],
  play: async ({ canvas, canvasElement, userEvent }) => {
    const wait = canvas.getByText('wait.');

    await expect(canvas.getByText('Slot')).toBeVisible();
    await expect(wait).toHaveClass('line-through');

    // a click marks a word and shows it
    await userEvent.click(canvas.getByText('lost'));
    await expect(getMarked(canvasElement)).toBe('lost');
    await expect(opened.store.getState().frame).toBe(LOST_FRAME);
    await expect(canvas.getByText('lost')).toHaveAttribute('aria-current');

    // the arrow keys move and extend the marking
    await userEvent.keyboard('{ArrowRight}{Shift>}{ArrowRight}{/Shift}');
    await expect(getMarked(canvasElement)).toBe('um a');
    await userEvent.keyboard('{ArrowLeft}');
    await expect(getMarked(canvasElement)).toBe('lost');
    await userEvent.keyboard('{ArrowRight}{Backspace}');
    await expect(canvas.getByText('um')).toHaveClass('line-through');
    await expect(opened.store.getState().history.done.at(-1)?.label).toBe(
      'Cut a word',
    );

    // the same key brings a word back that is cut
    await userEvent.keyboard('{Delete}');
    await expect(canvas.getByText('um')).not.toHaveClass('line-through');

    // other keys are left to the timeline
    await userEvent.keyboard('{Meta>}{ArrowLeft}{/Meta}x');
    await userEvent.keyboard('{Escape}{ArrowLeft}');
    await expect(getMarked(canvasElement)).toBe('');
  },
};

export const Marking: Story = {
  decorators: [withFilm()],
  play: async ({ canvas, canvasElement, userEvent }) => {
    const { left, top } = canvas.getByText('lost').getBoundingClientRect();
    const end = canvas.getByText('morning').getBoundingClientRect();
    const held = { button: 0, buttons: 1 };

    await fireEvent.pointerDown(canvas.getByText('lost'), {
      ...held,
      clientX: left + 2,
      clientY: top + 2,
    });

    // beside the words, nothing changes
    for (const point of [
      { clientX: 1, clientY: 1 },
      { clientX: end.left + 2, clientY: end.top + 2 },
    ]) {
      await fireEvent.pointerMove(document, { ...held, ...point });
    }

    await fireEvent.pointerUp(document);
    await expect(getMarked(canvasElement)).toBe('lost um a morning');
    await expect(canvas.getByText('4 words')).toBeVisible();

    await userEvent.click(canvas.getByRole('button', { name: 'Cut' }));
    await expect(canvas.getByText('lost')).toHaveClass('line-through');
    await userEvent.click(canvas.getByRole('button', { name: 'Put back' }));
    await expect(canvas.getByText('lost')).not.toHaveClass('line-through');

    // Shift and a click mark everything up to there
    await fireEvent.pointerDown(canvas.getByText('Every'), held);
    await fireEvent.pointerDown(canvas.getByText('week'), {
      ...held,
      shiftKey: true,
    });
    await expect(getMarked(canvasElement)).toBe('Every week');
    await fireEvent.pointerUp(document);

    await fireEvent.pointerDown(
      canvas.getByLabelText('Words of the film'),
      held,
    );
    await expect(getMarked(canvasElement)).toBe('');
  },
};

export const OtherWords: Story = {
  decorators: [withFilm()],
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText('offers'));
    await userEvent.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Change the words' }),
    );

    const field = canvas.getByLabelText('New words');

    await expect(field).toHaveValue('offers the three');
    await userEvent.clear(field);
    await userEvent.keyboard('{Enter}');
    await userEvent.type(field, 'finds the four{Enter}');

    // the old words stay until the new ones are recorded
    await expect(
      canvas.getByText('The line has other words now'),
    ).toBeVisible();
    await expect(canvas.getByText('finds the four')).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Record it again' }),
    );
    await expect(opened.store.getState()).toMatchObject({
      workspace: 'record',
      line: 'line-1',
    });
  },
};

export const LinesAndSuggestions: Story = {
  decorators: [
    withFilm((created) => {
      created.setState(({ history, talk: conversation }) => ({
        history: startHistory(
          applyEdits(history.film, [
            {
              type: 'addLines',
              lines: [
                { text: 'Every week I lost a morning.' },
                { text: 'Then we built Slot.' },
              ],
            },
            {
              type: 'addTake',
              take: { line: 'line-1', source: talk.id, in: 0, out: 150 },
            },
          ]),
        ),
        talk: {
          ...conversation,
          entries: [
            {
              id: 'entry-1',
              author: 'eddy',
              text: '',
              steps: [],
              suggestions: [
                {
                  id: 'suggestion-1',
                  title: 'Cut a word',
                  reason: 'It is stronger.',
                  tool: 'cut_words',
                  input: {
                    reason: 'It is stronger.',
                    phrases: [{ recording: talk.id, word: 20, text: 'Slot' }],
                  },
                  state: 'waiting',
                },
              ],
            },
          ],
        },
      }));
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    const slot = canvas.getByText('Slot').closest('article')!;

    await expect(canvas.getByText('Not recorded')).toBeVisible();
    await expect(slot).toHaveTextContent('Eddy');
    await userEvent.click(
      canvas.getByRole('button', { name: 'Go to 0:00.00' }),
    );
    await expect(opened.store.getState().frame).toBe(0);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Record this line' }),
    );
    await expect(opened.store.getState().line).toBe('line-2');
  },
};

export const ShowingASuggestion: Story = {
  decorators: [withFilm()],
  play: async ({ canvas }) => {
    const { tryEdits } = opened.store.getState();
    const cut = applyEdits(film, [{ type: 'removeClip', clip: 'clip-1' }]);

    // the text follows a suggestion, but not something that is dragged
    tryEdits([{ type: 'removeClip', clip: 'clip-1' }]);
    await expect(canvas.getByText('lost')).not.toHaveClass('line-through');
    opened.store.setState({ preview: 'suggestion-1' });
    await expect(opened.store.getState().draft?.film).toEqual(cut);
    await expect(canvas.findByText('lost')).resolves.toHaveClass(
      'line-through',
    );
  },
};

export const Playing: Story = {
  decorators: [
    withFilm((created) => {
      created.setState({ isPlaying: true, frame: 440 });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByText('again.')).toBeInTheDocument();
    await expect(
      canvas.getByText('enough.').getAttribute('aria-current'),
    ).toBeNull();
    opened.store.setState({ frame: 310 });
    await expect(canvas.findByText('One')).resolves.toBeVisible();
  },
};

export const NotRead: Story = {
  decorators: [
    withFilm((created) => {
      created.setState({
        transcripts: {},
        history: startHistory(
          applyEdits(film, [
            {
              type: 'addClips',
              clips: [{ source: 'source-4', in: 0, out: 90 }],
            },
          ]),
        ),
      });
    }),
  ],
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('Nobody speaks here.')).toBeVisible();

    const [listen] = canvas.getAllByRole('button', { name: /^Listen/ });

    await expect(listen).toHaveTextContent('about $0.06');
    await userEvent.click(listen!);
    await expect(
      opened.store.getState().bridge.transcribe,
    ).toHaveBeenCalledOnce();
  },
};

export const Empty: Story = {
  decorators: [
    withFilm((created) => {
      created.setState({
        history: startHistory(createFilm('Empty')),
        transcripts: { other: transcript },
      });
    }),
  ],
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/reads like a text/)).toBeVisible();
  },
};

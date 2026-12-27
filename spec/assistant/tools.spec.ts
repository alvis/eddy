import { describe, expect, it, vi } from 'vitest';

import { planSuggestion, TOOL_GROUPS, TOOLS } from '#assistant';
import { applyEdit, applyEdits, layoutFilm } from '#film';

import { say } from '../speech/fixtures';

import { change, createBench, emptyFilm, film, measure, read } from './bench';

import type { Plan, Workbench } from '#assistant';
import type { Film } from '#film';

const WHOLE =
  'Every week I lost um a morning. Now it takes one message. Try it today, you know.';

// plans a change and makes it
const use = (
  tool: string,
  input: Record<string, unknown>,
  bench: Workbench = createBench(),
): Plan & { film: Film } => {
  const plan = planSuggestion(bench, {
    tool,
    input: { reason: 'It is shorter.', ...input },
  });

  return { ...plan, film: applyEdits(bench.film, plan.edits) };
};

const look = async (
  name: string,
  input: Record<string, unknown> = {},
  bench: Workbench = createBench(),
): Promise<string> => {
  const tool = TOOLS.find((candidate) => candidate.name === name);

  if (tool?.kind !== 'look') {
    throw new Error(`${name} does not look`);
  }

  return tool.look(bench, input);
};

// words of the recording as Claude names them
const say1 = (word: number, text: string) => ({
  recording: 'source-1',
  word,
  text,
});

const part = (from: object, to: object) => ({
  recording: 'source-1',
  from,
  to,
});

describe('co:TOOLS', () => {
  it('should have names of their own and a group', () => {
    const names = TOOLS.map(({ name }) => name);
    const groups = new Set(TOOL_GROUPS.map(({ group }) => group));

    expect(new Set(names).size).toBe(names.length);
    expect(TOOLS.every(({ group }) => groups.has(group))).toBe(true);
  });
});

describe('looking at the film', () => {
  it('should read the film with what is cut out', async () => {
    const { film: cut } = use('cut_words', {
      phrases: [say1(12, 'Try it today,')],
    });
    const text = await look('read_film', {}, createBench(cut));

    expect(text).toContain('source-1 "talk.mov", video, 0:20.0');
    expect(text).toContain(
      'source-2 "screen.mp4", video, 0:20.0, without sound, not listened to yet',
    );
    expect(text).toContain('source-4 "photo.jpg", picture');
    expect(text).toContain('[0]Every week I lost <um> a morning.');
    expect(text).toContain('{[12]Try it today,} [15]you know.');
  });

  it('should count the words of a long cut only', async () => {
    const { film: cut } = use('cut_words', {
      phrases: [
        say1(0, 'Every week I lost um a morning. Now it takes one message.'),
        say1(12, 'Try'),
      ],
    });

    expect(await look('read_film', {}, createBench(cut))).toContain(
      '{[12]Try} [13]it today, you know.',
    );
  });

  it('should count the words of a very long cut', async () => {
    const long = {
      talk: say(
        Array.from({ length: 30 }, (_, index) => `w${index}`).join(' '),
      ),
    };
    const bench = createBench(film, { transcripts: long });
    const { film: cut } = use(
      'cut_part',
      part({ word: 5, text: 'w5' }, { word: 25, text: 'w25' }),
      bench,
    );
    const text = await look('read_film', {}, { ...bench, film: cut });

    expect(text).toContain('[0]w0 w1 w2 w3 w4 {[5] 21 words} [26]w26 w27');
  });

  it('should read lines, layers, transitions and zooms', async () => {
    const full = change(
      { type: 'splitClip', clip: 'clip-1', at: 300 },
      { type: 'setJoin', clip: 'clip-2', join: { kind: 'blur', frames: 10 } },
      {
        type: 'addLines',
        lines: [
          { heading: 'Start', text: 'Every week I lost a morning.' },
          { heading: 'End', text: 'Come and see.' },
        ],
      },
      {
        type: 'addTake',
        take: { line: 'line-1', source: 'source-1', in: 0, out: 150 },
      },
      {
        type: 'changeLine',
        line: 'line-1',
        change: { text: 'Every day I lost an hour.' },
      },
      {
        type: 'addPiece',
        piece: {
          track: 'screen-1',
          source: 'source-2',
          clip: 'clip-1',
          at: 30,
          in: 0,
          length: 60,
          place: 'bubble',
        },
      },
      {
        type: 'addPiece',
        piece: {
          track: 'music-1',
          source: 'source-3',
          clip: 'clip-1',
          at: 0,
          in: 0,
          length: 600,
          gain: -20,
        },
      },
      {
        type: 'addZoom',
        zoom: {
          clip: 'clip-1',
          at: 60,
          length: 30,
          scale: 1.2,
          x: 0.5,
          y: 0.5,
        },
      },
      {
        type: 'changeTrack',
        track: 'voice',
        change: { isMuted: true, isLocked: true, isHidden: true, gain: -3 },
      },
    );
    const text = await look('read_film', {}, createBench(full));

    expect(text).toContain(
      'voice "Voice" locked by the person hidden muted -3 dB',
    );
    expect(text).toContain('## Start\n(0:00.0, source-1, line-1');
    expect(text).toContain(
      'has to be recorded again as "Every day I lost an hour."',
    );
    expect(text).toContain('## End\n(line-2, not recorded yet) Come and see.');
    expect(text).toContain('Transition at 0:10.0: blur.');
    expect(text).toContain(
      'piece-1 at 0:01.0 to 0:03.0: source-2 "screen.mp4" (screen-1, bubble).',
    );
    expect(text).toContain('source-3 "song.mp3" (music-1, -20 dB)');
    expect(text).toContain('zoom-1 at 0:02.0 to 0:03.0: zoom 1.2 times.');
    expect(text).toContain('1 lines are not recorded yet.');
  });

  it('should tell what was not listened to, and where nobody speaks', async () => {
    const both = change({
      type: 'addClips',
      clips: [{ source: 'source-2', in: 0, out: 60 }],
    });

    expect(
      await look('read_film', {}, createBench(both, { transcripts: {} })),
    ).toContain('(0:00.0, source-1) Nobody listened to it yet.');
    expect(await look('read_film', {}, createBench(both))).toContain(
      '(0:20.0, source-2) Nobody speaks.',
    );
    expect(await look('read_film', {}, createBench(emptyFilm))).toContain(
      'The film is still empty.',
    );
  });

  it('should read a recording in parts', async () => {
    const long = say(Array.from({ length: 3100 }, () => 'yes').join(' '));
    const bench = createBench(film, { transcripts: { talk: long } });

    expect(await look('read_recording', { recording: 'source-1' })).toContain(
      '0 s to 10 s: A person sits at a desk with a red lamp.',
    );
    expect(
      await look('read_recording', { recording: 'source-1' }, bench),
    ).toContain('It goes on with first_word 3000.');

    // the scene ends before these words
    const rest = await look(
      'read_recording',
      { recording: 'source-1', first_word: 3000 },
      bench,
    );

    expect(rest).toContain('[3000]yes');
    expect(rest).not.toContain('red lamp');

    const silent = { ...say(''), words: [], scenes: [] };

    expect(
      await look(
        'read_recording',
        { recording: 'source-1' },
        createBench(film, { transcripts: { talk: silent } }),
      ),
    ).toContain('Nobody speaks.');
  });

  it('should explain which recordings can be read', async () => {
    await expect(
      look('read_recording', { recording: 'source-9' }),
    ).rejects.toThrow('source-1 (talk.mov), source-2');
    await expect(
      look('read_recording', { recording: 'source-2' }),
    ).rejects.toThrow('was not listened to yet');
    await expect(look('read_recording')).rejects.toThrow('The input is wrong');
  });

  it('should search what is said and seen', async () => {
    expect(await look('search_footage', { query: 'message' })).toBe(
      'source-1, 0:06.4 to 0:10.9, said from word 7, Now it takes one message.',
    );
    expect(await look('search_footage', { query: 'red lamp' })).toContain(
      'seen, A person sits',
    );
    expect(await look('search_footage', { query: 'elephant' })).toBe(
      'Nothing was found.',
    );
  });

  it('should watch a short part', async () => {
    const watch = vi.fn<Workbench['watch']>(async () => 'Two people.');
    const input = {
      recording: 'source-1',
      question: 'Who is there?',
      from_second: 2,
      to_second: 5,
    };

    expect(await look('watch', input, createBench(film, { watch }))).toBe(
      'Two people.',
    );
    expect(watch).toHaveBeenCalledWith(film.sources[0], {
      question: 'Who is there?',
      start: 2,
      end: 5,
    });
    await expect(look('watch', { ...input, to_second: 900 })).rejects.toThrow(
      'between 0 and 300',
    );
    await expect(look('watch', { ...input, to_second: 1 })).rejects.toThrow(
      'between 0 and 300',
    );
  });

  it('should tell what each look does', () => {
    const inputs: Record<string, unknown> = {
      read_film: {},
      read_recording: { recording: 'source-1' },
      search_footage: { query: 'coffee' },
      watch: {
        recording: 'source-1',
        question: 'Who?',
        from_second: 0,
        to_second: 1,
      },
      check_film: {},
    };

    expect(
      TOOLS.filter((tool) => tool.kind === 'look').map((tool) =>
        tool.describe(inputs[tool.name]),
      ),
    ).toEqual([
      'Read the film',
      'Read source-1',
      'Searched for “coffee”',
      'Watched source-1 from 0 to 1 seconds',
      'Checked the film',
    ]);
  });

  it('should measure the film', async () => {
    const planned = change(
      {
        type: 'addLines',
        lines: [{ text: 'Every week' }, { text: 'Later' }],
      },
      {
        type: 'addTake',
        take: { line: 'line-1', source: 'source-1', in: 0, out: 600 },
      },
      { type: 'changeLine', line: 'line-1', change: { text: 'Every day' } },
    );

    expect(await look('check_film', {}, createBench(planned))).toBe(
      [
        'Length: 0:20.0.',
        'Words: 17, 51 in a minute.',
        'Fillers: 1, at 0:03.0.',
        'Pauses longer than 0.7 seconds: 4, at 0:00.5, 0:05.5, 0:10.0, 0:16.8.',
        'Lines that are not recorded: line-2.',
        'Lines that have to be recorded again: line-1.',
      ].join('\n'),
    );
    expect(await look('check_film', {}, createBench(emptyFilm))).toContain(
      'Words: 0, 0 in a minute.\nFillers: none.',
    );
  });

  it('should list the first places only', async () => {
    const fillers = say(Array.from({ length: 25 }, () => '[um]').join(' '));

    expect(
      await look(
        'check_film',
        {},
        createBench(film, { transcripts: { talk: fillers } }),
      ),
    ).toContain('Fillers: 25, at 0:01.0');
  });
});

describe('working on words', () => {
  it('should cut words that are close to their number', () => {
    const plan = use('cut_words', { phrases: [say1(14, 'you know')] });

    expect(read(plan.film)).toBe(WHOLE.replace(' you know.', ''));
    expect(plan).toMatchObject({ title: 'Cut 2 words', before: 'you know.' });
    expect(use('cut_words', { phrases: [say1(13, 'it')] }).film).toEqual(
      use('cut_words', { phrases: [say1(12, 'it')] }).film,
    );
    expect(read(use('cut_words', { phrases: [say1(9, 'it')] }).film)).toContain(
      'Now takes',
    );
  });

  it.each([
    { text: 'every day', reason: '"every day" is not said as whole words' },
    { text: 'wee', reason: 'it says: "Every week I lost' },
    { text: '...', reason: 'is not said' },
  ])('should not cut $text', ({ text, reason }) => {
    expect(() => use('cut_words', { phrases: [say1(0, text)] })).toThrow(
      reason,
    );
  });

  it('should bring words back', () => {
    const { film: cut } = use('cut_words', {
      phrases: [say1(7, 'Now it takes one message.')],
    });
    const bench = createBench(cut);
    const plan = use(
      'bring_back_words',
      { phrases: [say1(11, 'message')] },
      bench,
    );

    expect(read(plan.film)).toContain('morning. message. Try');
    expect(plan.title).toBe('Bring back a word');
    expect(() =>
      use('cut_words', { phrases: [say1(8, 'it takes')] }, bench),
    ).toThrow('not in the film');
    expect(() => use('bring_back_words', { phrases: [say1(8, 'it')] })).toThrow(
      'in the film already',
    );
  });

  it('should plan other words', () => {
    const plan = use('change_words', {
      ...say1(10, 'one message'),
      new_text: 'a single tap',
    });

    expect(plan).toMatchObject({
      title: 'Say 2 words differently',
      before: 'one message.',
      after: 'a single tap',
    });
    expect(plan.film.lines).toEqual([{ id: 'line-1', text: 'a single tap' }]);
    expect(() =>
      use(
        'change_words',
        { ...say1(10, 'one message'), new_text: 'one tap' },
        createBench(plan.film),
      ),
    ).toThrow('belong to line-1');

    const { film: cut } = use('cut_words', { phrases: [say1(10, 'one')] });

    expect(() =>
      use(
        'change_words',
        { ...say1(9, 'takes one'), new_text: 'costs' },
        createBench(cut),
      ),
    ).toThrow('without a cut');
  });

  it('should cut all fillers', () => {
    const plan = use('cut_fillers', {});
    const two = createBench(film, {
      transcripts: { talk: say('So [um] we [uh] go.') },
    });

    expect(read(plan.film)).toBe(WHOLE.replace(' um', ''));
    expect(plan.title).toBe('Cut a filler');
    expect(use('cut_fillers', {}, two).title).toBe('Cut 2 fillers');
    expect(() => use('cut_fillers', {}, createBench(plan.film))).toThrow(
      'no fillers left',
    );
  });
});

describe('working on the script', () => {
  const planned = change(
    {
      type: 'addLines',
      lines: [{ text: 'One.' }, { text: 'Two.' }, { text: 'Three.' }],
    },
    {
      type: 'addTake',
      take: { line: 'line-2', source: 'source-1', in: 300, out: 400 },
    },
    {
      type: 'addTake',
      take: { line: 'line-2', source: 'source-1', in: 420, out: 500 },
    },
    { type: 'trimClip', clip: 'clip-1', range: { in: 300, out: 400 } },
  );
  const bench = createBench(planned);
  const listLines = (current: Film): string[] =>
    current.lines.map(({ text }) => text);

  it('should add lines at the end or after another one', () => {
    const lines = [{ text: 'New.' }];

    expect(listLines(use('write_lines', { lines }, bench).film).at(-1)).toBe(
      'New.',
    );
    expect(use('write_lines', { lines }, bench).title).toBe('Add a line');

    const after = use(
      'write_lines',
      { lines: [...lines, ...lines], after: 'line-1' },
      bench,
    );

    expect(listLines(after.film).slice(0, 3)).toEqual(['One.', 'New.', 'New.']);
    expect(after.title).toBe('Add 2 lines');
  });

  it('should change, move and remove a line', () => {
    const changed = use(
      'change_line',
      { line: 'line-2', new_text: 'Second.' },
      bench,
    );

    expect(changed).toMatchObject({
      title: 'Change line 2',
      before: 'Two.',
      after: 'Second.',
      frame: 0,
    });
    expect(listLines(changed.film)[1]).toBe('Second.');
    expect(
      listLines(
        use('move_line', { line: 'line-1', after: 'line-2' }, bench).film,
      ),
    ).toEqual(['Two.', 'One.', 'Three.']);
    expect(listLines(use('move_line', { line: 'line-3' }, bench).film)).toEqual(
      ['Three.', 'One.', 'Two.'],
    );
    expect(
      listLines(use('remove_line', { line: 'line-3' }, bench).film),
    ).toEqual(['One.', 'Two.']);
    expect(() => use('remove_line', { line: 'line-7' }, bench)).toThrow(
      'no line-7',
    );
  });

  it('should choose another take', () => {
    const { film: chosen, title } = use(
      'choose_take',
      { take: 'take-2' },
      bench,
    );

    expect(title).toBe('Choose another take of line 2');
    expect(chosen.clips).toMatchObject([{ in: 420, out: 500 }]);
    expect(() => use('choose_take', { take: 'take-9' }, bench)).toThrow(
      'no take-9',
    );
  });
});

describe('working on the main lane', () => {
  it('should cut pauses', () => {
    const { film: cut, title } = use('cut_pauses', {});

    expect(title).toBe('Cut 4 pauses');
    expect(read(cut)).toBe(WHOLE);
    expect(measure(cut)).toBeLessThan(measure(film) - 200);
    expect(() => use('cut_pauses', {}, createBench(cut))).toThrow(
      'no pauses left',
    );
    expect(use('cut_pauses', { shortest: 3 }).title).toBe('Cut a pause');
  });

  it('should cut a part by its words or its seconds', () => {
    const words = use(
      'cut_part',
      part({ word: 7, text: 'Now it' }, { word: 11, text: 'one message' }),
    );
    const seconds = use('cut_part', part({ second: 6 }, { second: 10 }));

    expect(read(words.film)).toBe(
      WHOLE.replace(' Now it takes one message.', ''),
    );
    expect(read(seconds.film)).toBe(read(words.film));
    expect(() => use('cut_part', part({ second: 6 }, { second: 2 }))).toThrow(
      'ends before it begins',
    );
    expect(() => use('cut_part', part({}, { second: 2 }))).toThrow(
      'by word and text, or by second',
    );
  });

  it('should not cut what the film does not show', () => {
    const { film: short } = use(
      'cut_part',
      part({ second: 11 }, { second: 20 }),
    );
    const gone = part({ second: 14 }, { second: 16 });

    expect(() => use('cut_part', gone, createBench(short))).toThrow(
      'Nothing would change',
    );
    expect(() => use('cut_part', { ...gone, recording: 'source-2' })).toThrow(
      'Nothing would change',
    );
  });

  it('should add a part at the end, before or after something', () => {
    const { film: short } = use(
      'cut_part',
      part({ second: 0 }, { second: 11 }),
    );
    const bench = createBench(short);
    const strong = part(
      { word: 7, text: 'Now' },
      { word: 11, text: 'message' },
    );

    expect(read(use('add_clip', strong, bench).film)).toBe(
      'Try it today, you know. Now it takes one message.',
    );
    expect(
      read(use('add_clip', { ...strong, before: say1(12, 'Try') }, bench).film),
    ).toBe('Now it takes one message. Try it today, you know.');

    const inside = use(
      'add_clip',
      { ...strong, after: say1(14, 'today') },
      bench,
    );

    expect(read(inside.film)).toBe(
      'Try it today, Now it takes one message. you know.',
    );
    expect(inside.title).toBe('Add a part of talk.mov');
    expect(inside.frame).toBeGreaterThan(0);
    // a place beside the end of a clip needs no split
    const { film: cut } = use('cut_part', part({ second: 6 }, { second: 20 }));
    const beside = use(
      'add_clip',
      { ...strong, after: say1(6, 'morning') },
      createBench(cut),
    );

    expect(beside.edits).toHaveLength(1);
    expect(read(beside.film)).toBe(
      'Every week I lost um a morning. Now it takes one message.',
    );
    expect(() =>
      use('add_clip', { ...strong, after: say1(0, 'Every') }, bench),
    ).toThrow('does not show this moment of talk.mov');
    expect(() =>
      use('add_clip', {
        ...part({ second: 0 }, { second: 2 }),
        recording: 'source-3',
      }),
    ).toThrow('Use add_sound');
  });

  it('should move a part', () => {
    const strong = part(
      { word: 12, text: 'Try it' },
      { word: 16, text: 'know' },
    );
    const first = use('move_part', { ...strong, before: say1(0, 'Every') });

    expect(read(first.film)).toBe(
      'Try it today, you know. Every week I lost um a morning. Now it takes one message.',
    );
    expect(measure(first.film)).toBe(measure(film));

    // a part that consists of several clips stays together
    const { film: cut } = use('cut_words', { phrases: [say1(4, 'um')] });
    const last = use(
      'move_part',
      {
        ...part({ word: 0, text: 'Every' }, { word: 6, text: 'morning' }),
        after: say1(11, 'message'),
      },
      createBench(cut),
    );

    expect(read(last.film)).toBe(
      'Now it takes one message. Every week I lost a morning. Try it today, you know.',
    );
    expect(() =>
      use('move_part', { ...strong, after: say1(14, 'today') }),
    ).toThrow('into itself');
    expect(() =>
      use(
        'move_part',
        { ...strong, before: say1(0, 'Every') },
        createBench(use('cut_part', strong).film),
      ),
    ).toThrow('does not show this part');
  });

  it('should set a transition at a cut', () => {
    const { film: cut } = use('cut_part', part({ second: 6 }, { second: 11 }));
    const bench = createBench(cut);
    const wipe = use(
      'set_transition',
      { before: say1(12, 'Try'), kind: 'wipe', seconds: 1 },
      bench,
    );

    expect(wipe.title).toBe('Transition: wipe');
    expect(wipe.film.clips[1]!.join).toEqual({ kind: 'wipe', frames: 30 });

    const none = use(
      'set_transition',
      { before: say1(12, 'Try'), kind: 'none' },
      createBench(wipe.film),
    );

    expect(none.title).toBe('Take a transition away');
    expect(none.film.clips[1]!.join).toBeUndefined();

    for (const before of [say1(0, 'Every'), say1(16, 'know')]) {
      expect(() =>
        use('set_transition', { before, kind: 'wipe' }, bench),
      ).toThrow('no cut right before');
    }
  });
});

describe('working on the layers', () => {
  const at = say1(7, 'Now');

  it('should show a screen on a free layer', () => {
    const input = {
      recording: 'source-2',
      from_second: 2,
      at,
      seconds: 3,
      place: 'bubble',
    };
    const first = use('show_screen', input);

    expect(first.film.pieces).toEqual([
      {
        id: 'piece-1',
        track: 'screen-1',
        source: 'source-2',
        clip: 'clip-1',
        at: first.frame,
        in: 60,
        length: 90,
        place: 'bubble',
      },
    ]);

    // the layer is taken at this moment
    const second = use('show_screen', input, createBench(first.film));

    const [, layer] = second.film.tracks;

    expect(layer!.name).toBe('Screen 2');
    expect(second.film.pieces[1]!.track).toBe(layer!.id);
    expect(() => use('show_screen', { ...input, from_second: 90 })).toThrow(
      'is over before second 90',
    );
    expect(() =>
      use('show_screen', { ...input, recording: 'source-3' }),
    ).toThrow('Use add_sound');
  });

  it('should show a picture for as long as it is asked for', () => {
    const { film: shown } = use('show_screen', {
      recording: 'source-4',
      at,
      seconds: 4,
      place: 'full',
    });

    expect(shown.pieces[0]).toMatchObject({ in: 0, length: 120 });
  });

  it('should play music with a fade, and a sound without', () => {
    const music = use('add_sound', {
      recording: 'source-3',
      kind: 'music',
      at,
      decibels: -20,
    });
    const effect = use('add_sound', {
      recording: 'source-3',
      kind: 'effect',
      at,
      seconds: 1,
      decibels: 0,
    });

    expect(music.film.pieces[0]).toMatchObject({
      track: 'music-1',
      length: 5400,
      gain: -20,
      fadeIn: 45,
    });
    expect(effect.film.pieces[0]).toMatchObject({ length: 30, gain: 0 });
    expect(effect.film.pieces[0]).not.toHaveProperty('fadeIn');
    expect(() =>
      use('add_sound', {
        recording: 'source-2',
        kind: 'effect',
        at,
        decibels: 0,
      }),
    ).toThrow('has no sound');
  });

  it('should change and remove a piece', () => {
    const { film: shown } = use('show_screen', {
      recording: 'source-2',
      at,
      seconds: 3,
      place: 'full',
    });
    const bench = createBench(shown);
    const changed = use(
      'change_piece',
      { piece: 'piece-1', place: 'left', seconds: 2, decibels: -6 },
      bench,
    );

    expect(changed.film.pieces[0]).toMatchObject({
      place: 'left',
      length: 60,
      gain: -6,
    });
    expect(
      use('change_piece', { piece: 'piece-1' }, bench).film.pieces,
    ).toEqual(shown.pieces);
    expect(
      use('remove_piece', { piece: 'piece-1' }, bench).film.pieces,
    ).toEqual([]);
    expect(() => use('remove_piece', { piece: 'piece-9' }, bench)).toThrow(
      'no piece-9',
    );
  });

  it('should zoom once at a moment', () => {
    const input = { at, seconds: 2, scale: 1.2, x: 0.5, y: 0.4 };
    const { film: zoomed, frame } = use('add_zoom', input);
    const bench = createBench(zoomed);

    expect(layoutFilm(zoomed).zooms).toMatchObject([
      { start: frame, end: frame + 60, zoom: { scale: 1.2, x: 0.5, y: 0.4 } },
    ]);
    expect(() => use('add_zoom', input, bench)).toThrow('zoom at this moment');
    expect(use('remove_zoom', { zoom: 'zoom-1' }, bench).film.zooms).toEqual(
      [],
    );
    expect(() => use('remove_zoom', { zoom: 'zoom-1' })).toThrow('no zoom-1');
  });

  it('should change the sound of a layer', () => {
    const { film: quiet, title } = use('change_layer', {
      layer: 'music-1',
      decibels: -6,
      is_muted: true,
    });

    expect(title).toBe('Change the sound of Music');
    expect(quiet.tracks.find(({ id }) => id === 'music-1')).toMatchObject({
      gain: -6,
      isMuted: true,
    });
    expect(use('change_layer', { layer: 'voice' }).film.tracks).toEqual(
      film.tracks,
    );
    expect(() => use('change_layer', { layer: 'choir' })).toThrow(
      'There are: zoom',
    );

    const locked = applyEdit(film, {
      type: 'changeTrack',
      track: 'voice',
      change: { isLocked: true },
    });

    expect(() =>
      use('change_layer', { layer: 'voice' }, createBench(locked)),
    ).toThrow('locked Voice');
  });
});

describe('fn:planSuggestion', () => {
  it('should not plan what cannot be done', () => {
    const locked = applyEdit(film, {
      type: 'changeTrack',
      track: 'face',
      change: { isLocked: true },
    });

    expect(() =>
      use('cut_words', { phrases: [say1(0, 'Every')] }, createBench(locked)),
    ).toThrow('Nothing would change');
    expect(() => use('make_coffee', {})).toThrow('cannot do that any more');
    expect(() => use('read_film', {})).toThrow('cannot do that any more');
  });
});

import { applyEdits, createFilm } from '#film';

import type { Transcript } from '#speech';

const WORD_SECONDS = 0.4;
const GAP_SECONDS = 0.1;

/**
 * writes a transcript in which every word takes half a second
 * @param text words, in which `[um]` is a filler and `|` a pause of two seconds
 * @returns transcript
 */
export function say(text: string): Transcript {
  let time = 1;
  const words: Transcript['words'] = [];

  for (const part of text.split(' ')) {
    if (part === '|') {
      time += 2;
      continue;
    }

    const isFiller = part.startsWith('[');

    words.push({
      shown: `${part.replaceAll(/[[\]]/g, '')} `,
      start: Number(time.toFixed(2)),
      end: Number((time + WORD_SECONDS).toFixed(2)),
      ...(isFiller && { isFiller }),
    });
    time += WORD_SECONDS + GAP_SECONDS;
  }

  return {
    version: 1,
    language: 'en',
    timing: 'exact',
    words,
    scenes: [
      { start: 0, end: 10, seen: 'A person sits at a desk with a red lamp.' },
    ],
  };
}

/** what is said in the recording of the film */
export const transcript = say(
  'Every week I lost [um] a morning. | Now it takes one message. | Try it today, you know.',
);

export const transcripts = { talk: transcript };

/** film that shows a recording of 20 seconds from start to end */
export const film = applyEdits(createFilm('Launch'), [
  {
    type: 'addSource',
    source: {
      key: 'talk',
      name: 'talk.mov',
      path: '/footage/talk.mov',
      kind: 'video',
      frames: 600,
      size: { width: 1920, height: 1080 },
      hasSound: true,
    },
  },
  {
    type: 'addSource',
    source: {
      key: 'screen',
      name: 'screen.mp4',
      path: '/footage/screen.mp4',
      kind: 'video',
      frames: 600,
      size: { width: 1920, height: 1080 },
      hasSound: false,
    },
  },
  { type: 'addClips', clips: [{ source: 'source-1', in: 0, out: 600 }] },
]);

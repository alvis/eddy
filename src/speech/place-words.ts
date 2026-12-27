import { findThreshold, LEVELS_PER_SECOND } from '#film';

import { alignLoudness } from './align-loudness';
import { alignSounds } from './align-sounds';
import { spell } from './spelling';
import { findQuietest } from './stretches';

import type { Sounds } from './align-sounds';
import type { HeardWord } from './heard-text';
import type { Vocabulary } from './spelling';
import type { LevelSpan } from './stretches';
import type { SpokenWord } from './transcript';

/** shortest time a word keeps, in levels */
const SHORTEST_WORD = 5;

/** levels kept around the loud part of a word, as `s` and `h` are soft */
const SOFT_EDGE = 3;

/** part of a recording with what is known about it */
export interface Speech {
  words: HeardWord[];
  stretch: LevelSpan;
  /** what the word model heard in it, absent when there is no model */
  heard?: { sounds: Sounds; vocabulary: Vocabulary };
}

/** words with their times */
export interface PlacedWords {
  words: SpokenWord[];
  /** whether the times come from the sounds of the words */
  isExact: boolean;
}

/**
 * gives every word of a part the time it is said at
 * @param speech words and the part of the recording they are said in
 * @param levels loudness of the whole recording
 * @returns words with times in seconds from the start of the recording
 */
export function placeWords(
  speech: Speech,
  levels: ArrayLike<number>,
): PlacedWords {
  const { words, stretch } = speech;
  const threshold = findThreshold(levels);
  const exact = findSoundBorders(speech, levels);
  const ends =
    exact ??
    alignLoudness(
      words.map(({ shown }) => shown),
      levels,
      stretch,
    );

  return {
    isExact: exact !== undefined,
    words: words.map((word, index) => {
      const span = trimQuiet(
        levels,
        { start: ends[index - 1] ?? stretch.start, end: ends[index]! },
        threshold,
      );

      return {
        ...word,
        start: span.start / LEVELS_PER_SECOND,
        end: span.end / LEVELS_PER_SECOND,
      };
    }),
  };
}

/**
 * finds the borders between words from what the word model heard
 * @param speech words and the part of the recording they are said in
 * @param levels loudness of the whole recording
 * @returns level at which each word ends, nothing when the model did not help
 */
function findSoundBorders(
  speech: Speech,
  levels: ArrayLike<number>,
): number[] | undefined {
  const { words, stretch, heard } = speech;

  if (!heard) {
    return undefined;
  }

  const { sounds, vocabulary } = heard;
  const spans = alignSounds(
    sounds,
    spell(
      words.map(({ shown }) => shown),
      vocabulary,
    ),
  );
  const scale = (stretch.end - stretch.start) / sounds.moments;

  return spans?.map(({ last }, index) => {
    const next = spans[index + 1];

    // the model hears a letter once, somewhere in the middle of its sound
    return next
      ? findQuietest(levels, {
          start: stretch.start + Math.round((last + 1) * scale),
          end: stretch.start + Math.round(next.first * scale),
        })
      : stretch.end;
  });
}

/**
 * takes the silence away at both ends of a word
 * @param levels loudness of the recording
 * @param span part from one border to the next
 * @param threshold level that only speech is above
 * @returns the part in which the word is heard
 */
function trimQuiet(
  levels: ArrayLike<number>,
  span: LevelSpan,
  threshold: number,
): LevelSpan {
  const inside = Array.from(
    { length: span.end - span.start },
    (_, index) => levels[span.start + index]! > threshold,
  );
  const first = inside.indexOf(true);
  const last = inside.lastIndexOf(true);

  // a word that is whispered keeps all of its time
  return first < 0 || last - first < SHORTEST_WORD
    ? span
    : {
        start: Math.max(span.start, span.start + first - SOFT_EDGE),
        end: Math.min(span.end, span.start + last + 1 + SOFT_EDGE),
      };
}

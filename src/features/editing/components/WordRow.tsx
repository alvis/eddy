import { memo } from 'react';

import type { ReactElement } from 'react';

import type { ScriptWord } from '#speech';

/** words of a passage */
export interface WordRowProps {
  words: ScriptWord[];
  /** position of the first word in the whole script */
  offset: number;
  /** positions of the first and the last marked word */
  marked?: { first: number; last: number };
  /** position of the word that is said at the playhead */
  current?: number;
}

/** word with its position in the whole script */
interface PlacedWord {
  word: ScriptWord;
  position: number;
}

/** cut words that are shown, more are folded away */
const LONGEST_CUT = 12;

/**
 * shows words so that they can be marked
 *
 * It is drawn again only when it changes, as a long film has thousands of words.
 * @param props props of the component
 * @param props.words words in the order they are said
 * @param props.offset position of the first one
 * @param props.marked marked words
 * @param props.current word at the playhead
 * @returns rendered element
 */
export const WordRow = memo(function WordRow(
  props: WordRowProps,
): ReactElement {
  const { words, offset, marked, current } = props;
  const isMarked = (position: number): boolean =>
    marked !== undefined && position >= marked.first && position <= marked.last;

  return (
    <p
      className="font-script text-[15.5px] leading-normal text-pretty"
      dir="auto">
      {groupWords(words, offset).map((group) => {
        const [first] = group;
        const isLong =
          first!.word.clip === undefined && group.length > LONGEST_CUT;

        return isLong ? (
          <details key={first!.position} className="inline">
            <summary
              className="
                inline cursor-pointer rounded-full bg-raised px-2 py-0.5
                font-sans text-[12px] text-faint
                hover:text-ink
              ">
              {group.length} words cut
            </summary>{' '}
            {group.map((placed) => renderWord(placed, isMarked, current))}
          </details>
        ) : (
          group.map((placed) => renderWord(placed, isMarked, current))
        );
      })}
    </p>
  );
});

/**
 * divides words where a cut begins or ends
 * @param words words of the passage
 * @param offset position of the first one
 * @returns groups that are shown or cut as a whole
 */
function groupWords(words: ScriptWord[], offset: number): PlacedWord[][] {
  const groups: PlacedWord[][] = [];

  for (const [index, word] of words.entries()) {
    const last = groups.at(-1);
    const isCut = word.clip === undefined;
    const placed = { word, position: offset + index };

    if (last && (last[0]!.word.clip === undefined) === isCut) {
      last.push(placed);
    } else {
      groups.push([placed]);
    }
  }

  return groups;
}

/**
 * shows one word
 * @param placed word with its position
 * @param isMarked tells whether a position is marked
 * @param current position of the word at the playhead
 * @returns rendered element
 */
function renderWord(
  placed: PlacedWord,
  isMarked: (position: number) => boolean,
  current?: number,
): ReactElement {
  const { word, position } = placed;
  const { shown, clip, isFiller } = word;
  const look =
    clip === undefined
      ? 'text-faint line-through decoration-faint/60'
      : isFiller
        ? 'underline decoration-dim decoration-dotted underline-offset-4'
        : '';
  const background = isMarked(position)
    ? 'bg-ink/25'
    : position === current
      ? 'bg-ink/10'
      : '';

  return (
    <span
      key={position}
      aria-current={position === current ? 'location' : undefined}
      className={`
        cursor-text rounded-[3px] py-0.5
        ${look}
        ${background}
      `}
      data-marked={isMarked(position) || undefined}
      data-word={position}>
      {shown}
    </span>
  );
}

import { useEffect, useRef } from 'react';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Word } from '#film';

/** part of the text that begins on a new row */
export interface Paragraph {
  id: string;
  words: Word[];
}

/** text that somebody reads aloud */
export type PrompterProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  paragraphs: Paragraph[];
  /** word that is said now, counted from the first paragraph */
  position: number;
  /** height of the letters in pixels */
  textSize: number;
  /** rows that are seen at once */
  rows: number;
};

/** height of a row, as a share of the letters */
const ROW_HEIGHT = 1.28;

/** room for the soft edge below the last row, as a share of the letters */
const EDGE = 0.15;

/**
 * shows the words that come next as close to the lens as possible
 * @param props props of the component
 * @param props.paragraphs text to read
 * @param props.position word that is said now
 * @param props.textSize height of the letters
 * @param props.rows rows that are seen at once
 * @returns rendered element
 */
export const Prompter: FC<PrompterProps> = ({
  paragraphs,
  position,
  textSize,
  rows,
  ...divProps
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLSpanElement>(null);

  // the row that is read stays at the top, right below the lens
  useEffect(() => {
    const host = hostRef.current!;
    const word = wordRef.current;

    host.scrollTo({
      top: word ? word.offsetTop : 0,
      behavior: word ? 'smooth' : 'instant',
    });
  }, [position, paragraphs, textSize]);

  return (
    <div
      ref={hostRef}
      aria-label="Text to read"
      className="
        relative max-w-[15em] overflow-hidden prompter-edges text-center
        font-script text-balance select-none
      "
      role="group"
      style={{
        fontSize: textSize,
        lineHeight: ROW_HEIGHT,
        maxHeight: `${rows * ROW_HEIGHT + EDGE}em`,
      }}
      {...divProps}>
      {splitAt(paragraphs, position).map(({ id, said, current, next }) => (
        <p key={id} className="pb-[0.4em] text-[#e4e4e8]" dir="auto">
          <span className="text-[#8a8a92]">{said}</span>
          {current && (
            <span ref={wordRef} className="text-white">
              {current}
            </span>
          )}
          {next}
        </p>
      ))}
    </div>
  );
};

/**
 * splits every paragraph into what was said and what comes
 * @param paragraphs text to read
 * @param position word that is said now
 * @returns parts of each paragraph
 */
function splitAt(
  paragraphs: Paragraph[],
  position: number,
): Array<{ id: string; said: string; current: string; next: string }> {
  let start = 0;

  return paragraphs.map(({ id, words }) => {
    const index = Math.max(0, position - start);
    const isCurrent = position >= start && index < words.length;

    start += words.length;

    return {
      id,
      said: join(words.slice(0, index)),
      current: isCurrent ? words[index]!.shown : '',
      next: join(words.slice(isCurrent ? index + 1 : index)),
    };
  });
}

/**
 * writes words the way the script has them
 * @param words words to write
 * @returns text with its signs and spaces
 */
function join(words: Word[]): string {
  return words.map(({ shown }) => shown).join('');
}

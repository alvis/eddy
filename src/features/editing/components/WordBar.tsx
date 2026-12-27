import { useState } from 'react';

import { Button } from '#components/primitives/Button';
import { isSubmitKey } from '#components/utilities/isSubmitKey';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { ScriptWord } from '#speech';

/** bar below the script for the words that are marked */
export type WordBarProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
  /** words that are marked */
  words: ScriptWord[];
  onCutWords: () => void;
  onRestoreWords: () => void;
  /** receives the words to say instead */
  onChangeWords: (text: string) => void;
};

/**
 * offers what can be done with the marked words
 * @param props props of the component
 * @param props.words words that are marked
 * @param props.onCutWords cuts them out of the film
 * @param props.onRestoreWords shows them again
 * @param props.onChangeWords receives the words to say instead
 * @returns rendered element
 */
export const WordBar: FC<WordBarProps> = ({
  words,
  onCutWords,
  onRestoreWords,
  onChangeWords,
  ...divProps
}) => {
  const [isWriting, setIsWriting] = useState(false);
  const shown = words.filter(({ clip }) => clip !== undefined);
  const isWhole = new Set(words.map(({ clip }) => clip)).size === 1;
  const isCut = shown.length === 0;

  return (
    <div
      className="
        flex flex-none flex-col gap-2 border-t border-line bg-raised px-3 py-2.5
      "
      {...divProps}>
      <div className="flex items-center gap-1.5">
        <span className="flex-1 text-[12.5px] text-dim">
          {words.length === 1 ? '1 word' : `${words.length} words`}
        </span>
        <Button variant="primary" onClick={isCut ? onRestoreWords : onCutWords}>
          {isCut ? 'Put back' : 'Cut'}
        </Button>
        <Button
          aria-expanded={isWriting}
          disabled={isCut || !isWhole}
          title={
            isWhole
              ? 'Write what to say instead'
              : 'Mark words without a cut between them'
          }
          onClick={() => {
            setIsWriting(!isWriting);
          }}>
          Change the words
        </Button>
      </div>
      {isWriting && !isCut && isWhole && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            const text = new FormData(event.currentTarget).get(
              'text',
            ) as string;

            event.preventDefault();

            if (text.trim() === '') {
              return;
            }

            onChangeWords(text.trim());
            setIsWriting(false);
          }}>
          <textarea
            autoFocus
            aria-label="New words"
            className="
              field-sizing-content w-full resize-none rounded-[8px] border
              border-edge bg-ground px-2.5 py-1.5 font-script text-[14px]
            "
            defaultValue={shown
              .map((word) => word.shown)
              .join('')
              .trim()}
            dir="auto"
            name="text"
            onKeyDown={(event) => {
              if (!isSubmitKey(event)) {
                return;
              }

              event.preventDefault();
              event.currentTarget.form!.requestSubmit();
            }}
          />
          <div className="flex items-center gap-2">
            <span className="flex-1 text-[12px] text-faint">
              The film keeps the old words until you record the new ones.
            </span>
            <Button type="submit">Write it</Button>
          </div>
        </form>
      )}
    </div>
  );
};

import { isSubmitKey } from '#components/utilities/isSubmitKey';

import { useFilm, useSessionStore } from '#session';

import { splitParagraphs } from '../paragraphs';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** field at the end of the script */
export type NextLineProps = Omit<
  ComponentPropsWithoutRef<'textarea'>,
  'children' | 'onChange' | 'value'
>;

/**
 * lets the person add lines at the end, one after the other or a whole script at once
 * @param props props of the component
 * @returns rendered element
 */
export const NextLine: FC<NextLineProps> = (props) => {
  const { film } = useFilm();
  const { edit } = useSessionStore().getState();

  const add = (field: HTMLTextAreaElement): void => {
    const lines = splitParagraphs(field.value).map((text) => ({ text }));

    if (lines.length === 0) {
      return;
    }

    edit([{ type: 'addLines', lines }]);
    field.value = '';
  };

  return (
    <textarea
      aria-label="Next line"
      className="
        field-sizing-content w-full resize-none bg-transparent font-script
        text-[17px] leading-normal outline-none
        placeholder:text-faint
      "
      dir="auto"
      placeholder={
        film.lines.length === 0
          ? 'Write what you want to say, or paste a script. Every paragraph becomes a line.'
          : 'Write the next line'
      }
      rows={1}
      onBlur={({ currentTarget }) => {
        add(currentTarget);
      }}
      onKeyDown={(event) => {
        if (!isSubmitKey(event)) {
          return;
        }

        event.preventDefault();
        add(event.currentTarget);
      }}
      {...props}
    />
  );
};

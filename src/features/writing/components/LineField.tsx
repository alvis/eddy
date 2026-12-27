import { useEffect, useRef } from 'react';

import { isSubmitKey } from '#components/utilities/isSubmitKey';

import { splitParagraphs } from '../paragraphs';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** words of a line that are changed where they stand */
export type LineFieldProps = Omit<
  ComponentPropsWithoutRef<'textarea'>,
  'defaultValue' | 'onChange' | 'onSelect' | 'value'
> & {
  text: string;
  /** whether the person works on this line */
  isCurrent: boolean;
  onChoose: () => void;
  /** receives the words when the person leaves the line, never none */
  onWrite: (text: string) => void;
  /** receives the words when they become several lines, of which the last one may be empty */
  onSplit: (texts: string[]) => void;
  /** takes a line without words away, absent when it has to keep its words */
  onEmpty?: () => void;
};

/**
 * lets the person write a line, as in any text: Enter begins the next line, Backspace takes an empty one away
 * @param props props of the component
 * @param props.text words of the line
 * @param props.isCurrent whether the person works on this line
 * @param props.onChoose called when the person begins to work on it
 * @param props.onWrite receives the words when the person leaves the line
 * @param props.onSplit receives the words when they become several lines
 * @param props.onEmpty takes a line without words away
 * @returns rendered element
 */
export const LineField: FC<LineFieldProps> = ({
  text,
  isCurrent,
  onChoose,
  onWrite,
  onSplit,
  onEmpty,
  ...textareaProps
}) => {
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // the words can also change through Eddy or an undo
    fieldRef.current!.value = text;
  }, [text]);

  useEffect(() => {
    const field = fieldRef.current!;

    // a click has put the cursor where the person wants it
    if (!isCurrent || document.activeElement === field) {
      return;
    }

    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }, [isCurrent]);

  return (
    <textarea
      ref={fieldRef}
      className="
        field-sizing-content w-full resize-none bg-transparent font-script
        text-[17px] leading-normal text-pretty outline-none
        placeholder:text-faint
      "
      defaultValue={text}
      dir="auto"
      placeholder="What do you want to say?"
      rows={1}
      onBlur={({ currentTarget }) => {
        const written = currentTarget.value.trim();

        if (written !== '' && written !== text) {
          onWrite(written);
        }

        // it keeps the focus when the person only looks at another app
        if (written !== '' || document.activeElement === currentTarget) {
          return;
        }

        if (onEmpty) {
          onEmpty();
        } else {
          currentTarget.value = text;
        }
      }}
      onFocus={onChoose}
      onKeyDown={(event) => {
        const { value, selectionStart, selectionEnd } = event.currentTarget;

        if (event.key === 'Backspace' && value === '') {
          event.preventDefault();
          onEmpty?.();
        }

        if (!isSubmitKey(event)) {
          return;
        }

        event.preventDefault();

        // an empty line is the next line already
        if (value.trim() !== '') {
          onSplit([
            value.slice(0, selectionStart).trim(),
            value.slice(selectionEnd).trim(),
          ]);
        }
      }}
      onPaste={(event) => {
        const { value, selectionStart, selectionEnd } = event.currentTarget;
        const paragraphs = splitParagraphs(
          event.clipboardData.getData('text/plain'),
        );

        if (paragraphs.length <= 1) {
          return;
        }

        const before = value.slice(0, selectionStart);
        const after = value.slice(selectionEnd);

        event.preventDefault();
        onSplit(splitParagraphs(before + paragraphs.join('\n') + after));
      }}
      {...textareaProps}
    />
  );
};

import { useRef, useState } from 'react';

import { Icon } from '#components/primitives/Icon';
import { isSubmitKey } from '#components/utilities/isSubmitKey';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** field for a question to Eddy */
export type AskFormProps = Omit<
  ComponentPropsWithoutRef<'form'>,
  'children' | 'onSubmit'
> & {
  /** part of the film the question is about */
  about?: string;
  /** whether Eddy cannot take a question now */
  isDisabled: boolean;
  /** receives what the person wrote */
  onAsk: (text: string) => void;
  /** asks about the whole film instead */
  onDropTopic: () => void;
};

/**
 * lets the person write to Eddy
 * @param props props of the component
 * @param props.about part of the film the question is about
 * @param props.isDisabled whether Eddy cannot take a question now
 * @param props.onAsk receives what the person wrote
 * @param props.onDropTopic asks about the whole film instead
 * @returns rendered element
 */
export const AskForm: FC<AskFormProps> = ({
  about,
  isDisabled,
  onAsk,
  onDropTopic,
  ...formProps
}) => {
  const formRef = useRef<HTMLFormElement>(null);
  const [text, setText] = useState('');
  const isEmpty = text.trim() === '';

  return (
    <form
      ref={formRef}
      className="
        flex flex-col gap-1.5 rounded-[12px] border border-line bg-ground py-2
        pr-2 pl-3
        focus-within:border-faint
      "
      onSubmit={(event) => {
        event.preventDefault();

        // what is written stays until Eddy can take it
        if (isEmpty || isDisabled) {
          return;
        }

        onAsk(text.trim());
        setText('');
      }}
      {...formProps}>
      {about !== undefined && (
        <span
          className="
            flex h-[22px] max-w-full items-center gap-1 self-start rounded-[5px]
            bg-control pr-0.5 pl-2 text-[12px]
          ">
          <span className="truncate">About: {about}</span>
          <button
            aria-label="Ask about the whole film"
            className="
              rounded-[4px] p-0.5 text-dim
              hover:text-ink
            "
            title="Ask about the whole film"
            type="button"
            onClick={onDropTopic}>
            <Icon name="close" size={12} />
          </button>
        </span>
      )}
      <div className="flex items-end gap-2">
        <textarea
          aria-label="Ask Eddy"
          className="
            field-sizing-content max-h-40 min-h-[40px] w-full min-w-0 flex-1
            resize-none bg-transparent text-[13.5px] leading-normal outline-none
          "
          dir="auto"
          placeholder="Ask for a change, or ask a question"
          rows={2}
          value={text}
          onChange={({ target }) => {
            setText(target.value);
          }}
          onKeyDown={(event) => {
            if (!isSubmitKey(event)) {
              return;
            }

            event.preventDefault();
            formRef.current!.requestSubmit();
          }}
        />
        <button
          aria-label="Send"
          className="
            flex size-[30px] flex-none items-center justify-center rounded-full
            bg-eddy text-eddy-ink
            disabled:opacity-40
          "
          disabled={isEmpty || isDisabled}
          title="Send"
          type="submit">
          <Icon name="send" />
        </button>
      </div>
    </form>
  );
};

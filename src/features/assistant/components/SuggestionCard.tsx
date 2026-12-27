import { useEffect, useRef } from 'react';

import { Button } from '#components/primitives/Button';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Suggestion } from '#assistant';

/** change that Eddy suggests */
export type SuggestionCardProps = Omit<
  ComponentPropsWithoutRef<'article'>,
  'children'
> & {
  suggestion: Suggestion;
  /** place in the film, absent when it does not fit any more */
  time?: string;
  /** whether the person looks at it */
  isOpened: boolean;
  /** whether the film is played as if it was accepted */
  isPlayed: boolean;
  /** goes to its place in the film */
  onOpen: () => void;
  onPreview: () => void;
  onAccept: () => void;
  onDecline: () => void;
  /** takes the decision back, absent when that is not possible */
  onTakeBack?: () => void;
};

/**
 * shows one suggestion with what can be decided about it
 * @param props props of the component
 * @param props.suggestion change that is suggested
 * @param props.time place in the film
 * @param props.isOpened whether the person looks at it
 * @param props.isPlayed whether it is played
 * @param props.onOpen goes to its place in the film
 * @param props.onPreview plays it, or stops that
 * @param props.onAccept makes the change
 * @param props.onDecline leaves the film as it is
 * @param props.onTakeBack takes the decision back
 * @returns rendered element
 */
export const SuggestionCard: FC<SuggestionCardProps> = ({
  suggestion,
  time,
  isOpened,
  isPlayed,
  onOpen,
  onPreview,
  onAccept,
  onDecline,
  onTakeBack,
  ...articleProps
}) => {
  const cardRef = useRef<HTMLElement>(null);
  const { number, title, reason, before, after, state } = suggestion;
  const isWaiting = state === 'waiting';

  useEffect(() => {
    if (isOpened) {
      cardRef.current!.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpened]);

  return (
    <article
      ref={cardRef}
      aria-label={`Suggestion ${number}: ${title}`}
      className={`
        flex flex-col gap-2 rounded-[10px] border bg-raised px-3 py-2.5
        ${isOpened && isWaiting ? 'border-eddy-line' : 'border-transparent'}
        ${state === 'declined' ? 'opacity-60' : ''}
      `}
      {...articleProps}>
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="min-w-0 leading-snug font-semibold wrap-break-word">
          {isWaiting && <span className="text-eddy">{number} </span>}
          {title}
        </h3>
        {time !== undefined && (
          <button
            aria-label={`Go to ${time} in the film`}
            className="
              flex-none text-[12px] text-dim
              hover:text-ink
            "
            type="button"
            onClick={onOpen}>
            {time}
          </button>
        )}
      </header>
      <p className="text-[12.5px] leading-snug text-dim" dir="auto">
        {reason}
      </p>
      {(before ?? after) !== undefined && (
        <div
          className="
            flex flex-col gap-1.5 rounded-[8px] bg-ground px-3 py-2 font-script
            text-[13px] leading-snug wrap-break-word
          "
          dir="auto">
          {before !== undefined && (
            <del className="text-dim decoration-alert">{before}</del>
          )}
          {after !== undefined && <ins className="no-underline">{after}</ins>}
        </div>
      )}
      {isWaiting && time === undefined && (
        <p className="text-[12.5px] text-dim">
          The film has changed since, so this does not fit any more.
        </p>
      )}
      {isWaiting ? (
        <div className="flex gap-1.5">
          {time !== undefined && (
            <>
              <Button icon={isPlayed ? 'stop' : 'play'} onClick={onPreview}>
                {isPlayed ? 'Stop' : 'Play it'}
              </Button>
              <Button variant="eddy" onClick={onAccept}>
                Accept
              </Button>
            </>
          )}
          <Button variant="quiet" onClick={onDecline}>
            Decline
          </Button>
        </div>
      ) : (
        <p className="flex gap-2 text-[12px] font-semibold">
          <span className={state === 'accepted' ? 'text-eddy-text' : ''}>
            {state === 'accepted' ? 'Accepted' : 'Declined'}
          </span>
          {onTakeBack && (
            <button
              className="
                font-normal text-dim underline
                hover:text-ink
              "
              type="button"
              onClick={onTakeBack}>
              Undo
            </button>
          )}
        </p>
      )}
    </article>
  );
};

import { formatClock } from '#film';

import { getPlans, useSession, useSessionStore } from '#session';

import { SuggestionCard } from '../components/SuggestionCard';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Suggestion } from '#assistant';

/** suggestion with its place in the open film */
export type OfferProps = Omit<
  ComponentPropsWithoutRef<'article'>,
  'children'
> & {
  suggestion: Suggestion;
};

/**
 * lets the person decide about a suggestion for the open film
 * @param props props of the component
 * @param props.suggestion change that is suggested
 * @returns rendered element
 */
export const Offer: FC<OfferProps> = ({ suggestion, ...articleProps }) => {
  const { id, state } = suggestion;
  const store = useSessionStore();
  const film = useSession(({ history }) => history.film);
  const plan = useSession(getPlans).find(
    (planned) => planned.suggestion.id === id,
  )?.plan;
  const isLast = useSession(
    ({ history }) => history.done.at(-1)?.suggestion === id,
  );
  const isOpened = useSession((session) => session.suggestion === id);
  const isPlayed = useSession(({ preview }) => preview === id);
  const {
    openSuggestion,
    playSuggestion,
    acceptSuggestion,
    declineSuggestion,
    reopenSuggestion,
    undo,
  } = store.getState();

  const takeBack = (): void => {
    if (state === 'declined') {
      reopenSuggestion(id);
    } else {
      undo();
    }
  };

  return (
    <SuggestionCard
      isOpened={isOpened}
      isPlayed={isPlayed}
      suggestion={suggestion}
      time={plan && formatClock(plan.frame, film.rate)}
      onAccept={() => {
        acceptSuggestion(id);
      }}
      onDecline={() => {
        declineSuggestion(id);
      }}
      onOpen={() => {
        openSuggestion(id);
      }}
      onPreview={() => void playSuggestion(id)}
      // steps are only taken back in their order
      onTakeBack={state === 'declined' || isLast ? takeBack : undefined}
      {...articleProps}
    />
  );
};

import { Button } from '#components/primitives/Button';

import {
  estimateListening,
  useSession,
  useSessionStore,
  useFilm,
} from '#session';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Source } from '#film';

/** button that lets the app listen to a source */
export type ListenControlProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  source: Source;
};

const PERCENT = 100;

/** least amount that is written down, in dollars */
const CENT = 0.01;

/**
 * offers to listen to a source, shows how far it is, and nothing afterwards
 * @param props props of the component
 * @param props.source file of the film
 * @param props.className further classes
 * @returns rendered element
 */
export const ListenControl: FC<ListenControlProps> = ({
  source,
  className = '',
  ...divProps
}) => {
  const { id, key, kind } = source;
  const { film } = useFilm();
  const { listen, stopListening, setAssistantOpen } =
    useSessionStore().getState();
  const isRead = useSession(({ transcripts }) =>
    Object.hasOwn(transcripts, key),
  );
  const wordModel = useSession((state) => state.wordModel);
  const share = useSession(({ listening }) => listening[key]);
  const isReady = useSession(({ previews }) => previews[key] === 1);
  const isConnected = useSession(({ accounts }) =>
    accounts.some(
      (account) => account.service === 'openai' && account.isConnected,
    ),
  );
  const dollars = Math.max(CENT, estimateListening(source, film.rate));

  if (isRead) {
    return null;
  }

  return (
    <div
      className={`
        flex items-center gap-2 text-[12px] text-dim
        ${className}
      `}
      {...divProps}>
      {share === undefined ? (
        <Button
          disabled={!isReady}
          icon={kind === 'image' ? 'visible' : 'sound'}
          size="small"
          title={
            isConnected
              ? 'Writes down what is said and seen, with Astra from OpenAI'
              : 'Connect OpenAI first'
          }
          onClick={() => {
            if (isConnected) {
              void listen(id);
            } else {
              setAssistantOpen(true);
            }
          }}>
          {kind === 'image' ? 'Look at it' : 'Listen'}, about $
          {dollars.toFixed(2)}
        </Button>
      ) : (
        <>
          <span role="status">
            {wordModel === undefined
              ? `Listening, ${Math.round(share * PERCENT)}%`
              : `Loading the word finder once, ${Math.round(wordModel * PERCENT)}%`}
          </span>
          <Button
            size="small"
            variant="quiet"
            onClick={() => void stopListening(key)}>
            Stop
          </Button>
        </>
      )}
    </div>
  );
};

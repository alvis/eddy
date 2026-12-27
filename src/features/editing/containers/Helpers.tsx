import { Button } from '#components/primitives/Button';

import {
  cutFillers,
  listFillers,
  useSession,
  useSessionStore,
  useFilm,
} from '#session';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** helpers that edit the film */
export type HelpersProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'>;

/** work that Eddy knows how to do, with what it is told */
const REQUESTS = [
  {
    title: 'Make a first cut',
    text: 'Make a first cut from my recordings. Choose the best take of each thought, put them in the order that tells the story best, and leave out greetings, restarts and repetitions.',
  },
  {
    title: 'Make the film shorter',
    text: 'Find what the film can do without, and suggest the cuts that make it shorter without losing a thought.',
  },
  {
    title: 'Find a stronger beginning',
    text: 'Find the strongest sentence for the beginning of the film, one that makes people want to go on watching.',
  },
  {
    title: 'Zoom in at the right moments',
    text: 'Suggest zooms where a sentence matters most, where a cut jumps, and where something on a screen is too small to read.',
  },
  {
    title: 'Watch it as a critical viewer',
    text: 'Read and watch the film as a critical viewer who sees it for the first time. Tell me the three things that weaken it most, and suggest what would solve them.',
  },
];

/**
 * shows what can be done for the person
 * @param props props of the component
 * @returns rendered element
 */
export const Helpers: FC<HelpersProps> = (props) => {
  const { film } = useFilm();
  const store = useSessionStore();
  const { cutPauses, ask, setAssistantOpen } = store.getState();
  const fillers = useSession((state) => listFillers(state).length);
  const isThinking = useSession(({ thought }) => thought !== undefined);
  const isReady = useSession(({ levels }) =>
    film.clips.some(({ source: id }) =>
      film.sources.some((source) => source.id === id && levels[source.key]),
    ),
  );

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3"
      {...props}>
      <article className="flex flex-col gap-2 rounded-[10px] bg-raised p-3">
        <h3 className="font-semibold">Cut the pauses</h3>
        <p className="leading-relaxed text-dim">
          Takes out silence longer than 0.7 seconds and leaves a breath around
          every sentence. It listens on this Mac, so nothing is sent anywhere.
        </p>
        <Button className="self-start" disabled={!isReady} onClick={cutPauses}>
          Cut the pauses
        </Button>
      </article>
      <article className="flex flex-col gap-2 rounded-[10px] bg-raised p-3">
        <h3 className="font-semibold">Cut the filler words</h3>
        <p className="leading-relaxed text-dim">
          Takes out every “um” and every word that was said twice by accident.{' '}
          {fillers === 0
            ? 'The film has none now.'
            : `The film has ${fillers} of them.`}
        </p>
        <Button
          className="self-start"
          disabled={fillers === 0}
          onClick={() => {
            cutFillers(store);
          }}>
          Cut the filler words
        </Button>
      </article>
      <article className="flex flex-col gap-2 rounded-[10px] bg-raised p-3">
        <h3 className="font-semibold">Ask Eddy</h3>
        <p className="leading-relaxed text-dim">
          Eddy reads the film and suggests changes. You decide about each one.
        </p>
        <div className="flex flex-col items-start gap-1.5">
          {REQUESTS.map(({ title, text }) => (
            <Button
              key={title}
              disabled={isThinking}
              onClick={() => {
                setAssistantOpen(true);
                void ask(text);
              }}>
              {title}
            </Button>
          ))}
        </div>
      </article>
    </div>
  );
};

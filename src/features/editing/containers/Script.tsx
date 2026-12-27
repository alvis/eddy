import { useEffect, useRef } from 'react';

import {
  changeMarked,
  cutMarked,
  findMarkedSpan,
  getPlans,
  getScript,
  listMarkedWords,
  restoreMarked,
  selectFilm,
  useSession,
  useSessionStore,
} from '#session';

import { MissingLineCard } from '../components/MissingLineCard';
import { WordBar } from '../components/WordBar';
import { useWordMarking } from '../hooks/useWordMarking';

import { PassageCard } from './PassageCard';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { ScriptItem, ScriptWord } from '#speech';

/** film as a text */
export type ScriptProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'>;

/**
 * shows the film as a text in which words can be cut
 * @param props props of the component
 * @returns rendered element
 */
export const Script: FC<ScriptProps> = (props) => {
  const store = useSessionStore();
  const transcripts = useSession((state) => state.transcripts);
  const marking = useSession((state) => state.marking);
  // while something is dragged, the text waits for the end
  const film = useSession((state) =>
    state.preview === undefined ? state.history.film : selectFilm(state),
  );
  const plans = useSession(getPlans);
  const { items, words } = getScript(film, transcripts);
  const current = useSession(({ frame }) => findCurrent(words, frame));
  const isPlaying = useSession((state) => state.isPlaying);
  const listRef = useRef<HTMLDivElement>(null);
  const marked = findMarkedSpan(words, marking);
  const markedWords = listMarkedWords(words, marking);
  const isCut = markedWords.every(({ clip }) => clip === undefined);

  const { onKeyDown, onPointerDown } = useWordMarking(words, () => {
    (isCut ? restoreMarked : cutMarked)(store);
  });

  useEffect(() => {
    if (isPlaying) {
      listRef.current
        ?.querySelector('[aria-current="location"]')
        ?.scrollIntoView({ block: 'nearest' });
    }
  }, [current, isPlaying]);

  return (
    <div className="flex min-h-0 flex-1 flex-col" {...props}>
      <div
        ref={listRef}
        aria-label="Words of the film"
        className="
          min-h-0 flex-1 overflow-y-auto px-1.5 pt-1 pb-4
          focus-visible:outline-none
        "
        role="group"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}>
        {listRows(items).map(({ item, offset, end }) =>
          'words' in item ? (
            <PassageCard
              key={item.id}
              current={current}
              hasSuggestion={plans.some(
                ({ plan }) =>
                  plan !== undefined &&
                  plan.frame >= item.start &&
                  plan.frame < end,
              )}
              marked={marked}
              offset={offset}
              passage={item}
            />
          ) : (
            <MissingLineCard
              key={item.id}
              line={item.line}
              number={film.lines.indexOf(item.line) + 1}
              onRecord={() => {
                store.getState().openWorkspace('record', item.line.id);
              }}
            />
          ),
        )}
        {items.length === 0 && (
          <p
            className="
              m-2 rounded-[8px] border border-dashed border-edge p-6 text-center
              leading-relaxed text-dim
            ">
            Your film reads like a text here. Add a recording from the library,
            or write lines first.
          </p>
        )}
      </div>
      {markedWords.length > 0 && (
        <WordBar
          key={marked!.first}
          words={markedWords}
          onChangeWords={(text) => {
            changeMarked(store, text);
          }}
          onCutWords={() => {
            cutMarked(store);
          }}
          onRestoreWords={() => {
            restoreMarked(store);
          }}
        />
      )}
    </div>
  );
};

/**
 * finds the place of every passage
 * @param items film as a text
 * @returns items with the position of their first word and the film frame they end at
 */
function listRows(
  items: ScriptItem[],
): Array<{ item: ScriptItem; offset: number; end: number }> {
  const counts = items.map((item) => ('words' in item ? item.words.length : 0));

  return items.map((item, index) => ({
    item,
    offset: counts.slice(0, index).reduce((sum, count) => sum + count, 0),
    end:
      items.slice(index + 1).find((other) => 'words' in other)?.start ??
      Infinity,
  }));
}

/**
 * finds the word that is said at the playhead
 * @param words words in the order of the film
 * @param frame film position
 * @returns position in the script, or nothing before the first word
 */
function findCurrent(words: ScriptWord[], frame: number): number | undefined {
  const position = words.findLastIndex(
    (word) => word.frame !== undefined && word.frame <= frame,
  );

  return position < 0 ? undefined : position;
}

import { Button } from '#components/primitives/Button';
import { findTake, isOutdated } from '#film';
import { useFilm, useSessionStore } from '#session';

import { TakeCard } from '../components/TakeCard';

import type { FC } from 'react';

import type { BenchPartProps } from './Bench';

/**
 * shows every take of the line that a clip says
 * @param props props of the component
 * @param props.id clip that is selected
 * @returns rendered element, nothing for a clip without a line
 */
export const TakeBench: FC<BenchPartProps> = ({ id, ...divProps }) => {
  const { film } = useFilm();
  const store = useSessionStore();
  const { edit, select, openWorkspace } = store.getState();
  const used = findTake(
    film,
    film.clips.find((clip) => clip.id === id)!,
  );

  if (!used) {
    return null;
  }

  const { line } = used;

  const choose = (take: string): void => {
    edit([{ type: 'chooseTake', take }]);

    // the line has a new clip now, which stays selected
    const { film: changed } = store.getState().history;
    const clip = changed.clips.find(
      (candidate) => findTake(changed, candidate)?.line === line,
    );

    select(clip && { kind: 'clip', id: clip.id });
  };

  return (
    <div className="flex gap-2 overflow-x-auto" {...divProps}>
      {film.takes
        .filter((take) => take.line === line)
        .map((take, index) => (
          <TakeCard
            key={take.id}
            isInFilm={take === used}
            isOutdated={isOutdated(film, take)}
            number={index + 1}
            rate={film.rate}
            source={film.sources.find(({ id }) => id === take.source)!}
            take={take}
            onClick={() => {
              if (take !== used) {
                choose(take.id);
              }
            }}
          />
        ))}
      <div
        className="
          flex w-[146px] flex-none flex-col items-center justify-center gap-2
          rounded-[8px] border border-edge text-dim
        ">
        None of these right?
        <Button
          icon="record"
          size="small"
          onClick={() => {
            openWorkspace('record', line);
          }}>
          Record again
        </Button>
      </div>
    </div>
  );
};

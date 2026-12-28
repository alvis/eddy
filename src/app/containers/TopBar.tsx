import { Button } from '#components/primitives/Button';
import { IconButton } from '#components/primitives/IconButton';
import { AssistantToggle } from '#features/assistant';
import { formatTime } from '#film';

import { useSession, useSessionStore, useFilm } from '#session';

import { WORKSPACES } from '../workspaces';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** bar at the top of the window */
export type TopBarProps = Omit<
  ComponentPropsWithoutRef<'header'>,
  'children'
> & {
  /** goes back to all films */
  onLeave: () => void;
};

/** digits after the point of an amount in dollars */
const CENTS = 2;

/**
 * shows the film with its workspaces and exports it
 * @param props props of the component
 * @param props.onLeave goes back to all films
 * @returns rendered element
 */
export const TopBar: FC<TopBarProps> = ({ onLeave, ...headerProps }) => {
  const { film, layout } = useFilm();
  const { edit, exportFilm, openWorkspace } = useSessionStore().getState();
  const workspace = useSession((state) => state.workspace);
  const spending = useSession((state) => state.spending);
  const isExporting = useSession(({ exporting }) => exporting !== undefined);

  return (
    <header
      className="
        grid h-[46px] flex-none grid-cols-[1fr_auto_1fr] items-center border-b
        border-line bg-panel pr-3 pl-[84px] window-bar
      "
      {...headerProps}>
      <div className="flex min-w-0 items-center gap-2">
        <IconButton icon="home" label="All films" onClick={onLeave} />
        <input
          key={film.name}
          aria-label="Name of the film"
          className="
            field-sizing-content h-[26px] max-w-60 min-w-16 truncate
            rounded-[6px] bg-transparent px-1.5 text-[14px] font-semibold
            hover:bg-control
          "
          defaultValue={film.name}
          onBlur={({ target }) => {
            const name = target.value.trim();

            if (name && name !== film.name) {
              edit([{ type: 'rename', name }]);
            }
          }}
          onKeyDown={({ key, currentTarget }) => {
            if (key === 'Enter') {
              currentTarget.blur();
            }
          }}
        />
        <span className="text-dim">{formatTime(layout.frames, film.rate)}</span>
      </div>
      <nav
        aria-label="Workspaces"
        className="flex gap-px rounded-[7px] bg-ground p-[2px]">
        {WORKSPACES.map(({ value, label, render }) => (
          <button
            key={value}
            aria-current={value === workspace ? 'page' : undefined}
            className={`
              h-[28px] rounded-[6px] px-3 font-semibold
              disabled:opacity-45
              ${
                value === workspace
                  ? 'bg-ink text-ground'
                  : `
                    text-dim
                    hover:enabled:text-ink
                  `
              }
            `}
            disabled={!render}
            title={render ? undefined : `${label} comes next`}
            type="button"
            onClick={() => {
              openWorkspace(value);
            }}>
            {label}
          </button>
        ))}
      </nav>
      <div className="flex items-center justify-end gap-2">
        {spending && (
          <span
            className="truncate text-[12px] text-dim"
            title="What Claude and OpenAI cost in this month, and where they stop">
            {`$${spending.dollars.toFixed(CENTS)} of $${spending.limit}`}
          </span>
        )}
        <AssistantToggle />
        <Button
          disabled={layout.frames === 0 || isExporting}
          variant="primary"
          onClick={() => void exportFilm()}>
          Export
        </Button>
      </div>
    </header>
  );
};

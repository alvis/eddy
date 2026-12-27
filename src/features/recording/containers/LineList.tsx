import { useState } from 'react';

import { Button } from '#components/primitives/Button';
import { listMissingLines } from '#film';
import { useFilm, useSession, useSessionStore } from '#session';

import { LineCard } from '../components/LineCard';
import { LineEditor } from '../components/LineEditor';
import { findLine } from '../prompter/script';
import { useRecording, useRecordingStore } from '../stores/use-recording';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** script with what is still to be recorded */
export type LineListProps = Omit<ComponentPropsWithoutRef<'aside'>, 'children'>;

/** rows of a pasted script that belong to different lines */
const PARAGRAPH_BREAK = /\n\s*\n|\n/u;

/**
 * shows all lines of the script and how far each is recorded
 * @param props props of the component
 * @returns rendered element
 */
export const LineList: FC<LineListProps> = (props) => {
  const { film } = useFilm();
  const store = useSessionStore();
  const chosen = useSession(({ line }) => line);
  const editing = useRecording((state) => state.editing);
  const isBusy = useRecording(
    ({ phase }) => phase !== 'idle' && phase !== 'review',
  );
  const { chooseLine, editLine } = useRecordingStore().getState();
  const missing = listMissingLines(film);
  const current = findLine(film, chosen);
  const { edit } = store.getState();

  return (
    <aside
      aria-label="Script"
      className="
        flex w-[248px] flex-none flex-col border-r border-line bg-panel
      "
      {...props}>
      <div
        className="
          flex h-10 flex-none items-center justify-between border-b border-line
          px-3.5
        ">
        <h2 className="font-semibold">Lines</h2>
        {film.lines.length > 0 && (
          <span className="text-dim">
            {missing.length > 0
              ? `${missing.length} to record`
              : 'All recorded'}
          </span>
        )}
      </div>
      <ol className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2">
        {film.lines.map((line, index) =>
          line.id === editing ? (
            <li key={line.id}>
              <LineEditor
                line={line}
                onCancel={() => {
                  editLine();
                }}
                onRemove={() => {
                  editLine();
                  edit([{ type: 'removeLine', line: line.id }]);
                }}
                onSave={(change) => {
                  editLine();
                  edit([{ type: 'changeLine', line: line.id, change }]);
                }}
              />
            </li>
          ) : (
            <LineCard
              key={line.id}
              isCurrent={line === current}
              isDisabled={isBusy}
              isInFilm={!missing.includes(line)}
              line={line}
              number={index + 1}
              takes={film.takes.filter((take) => take.line === line.id).length}
              onChange={() => {
                editLine(line.id);
              }}
              onChoose={() => void chooseLine(line.id)}
            />
          ),
        )}
      </ol>
      <NewLines />
    </aside>
  );
};

/**
 * lets the person write or paste more lines
 * @returns rendered element
 */
const NewLines: FC = () => {
  const [text, setText] = useState('');
  const { film } = useFilm();
  const { edit } = useSessionStore().getState();
  const lines = text
    .split(PARAGRAPH_BREAK)
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <form
      className="flex flex-none flex-col gap-2 border-t border-line p-2"
      onSubmit={(event) => {
        event.preventDefault();
        edit([
          { type: 'addLines', lines: lines.map((line) => ({ text: line })) },
        ]);
        setText('');
      }}>
      <textarea
        aria-label="New lines"
        className="
          field-sizing-content max-h-48 min-h-14 resize-none rounded-[7px]
          border border-edge bg-ground p-2 font-script text-[14px]
          leading-[1.35]
          placeholder:text-faint
        "
        dir="auto"
        placeholder={
          film.lines.length > 0
            ? 'Write another line'
            : 'Paste your script. Every paragraph becomes a line.'
        }
        value={text}
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      {lines.length > 0 && (
        <Button size="small" type="submit">
          {lines.length === 1 ? 'Add the line' : `Add ${lines.length} lines`}
        </Button>
      )}
    </form>
  );
};

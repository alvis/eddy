import { useState } from 'react';

import { Button } from '#components/primitives/Button';
import { IconButton } from '#components/primitives/IconButton';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Line } from '#film';

/** form for the words of a line */
export type LineEditorProps = Omit<
  ComponentPropsWithoutRef<'form'>,
  'children' | 'onSubmit'
> & {
  line: Line;
  onSave: (change: Pick<Line, 'points' | 'text'>) => void;
  onCancel: () => void;
  onRemove: () => void;
};

const FIELD = `
  resize-none rounded-[7px] border border-edge bg-ground p-2 font-script
  text-[14px] leading-[1.35] text-ink [field-sizing:content]
  placeholder:text-faint
`;

/**
 * lets the person change what a line says
 * @param props props of the component
 * @param props.line line to change
 * @param props.onSave receives the new words
 * @param props.onCancel leaves the line as it is
 * @param props.onRemove takes the line out of the script
 * @returns rendered element
 */
export const LineEditor: FC<LineEditorProps> = ({
  line,
  onSave,
  onCancel,
  onRemove,
  ...formProps
}) => {
  const [text, setText] = useState(line.text);
  const [points, setPoints] = useState((line.points ?? []).join('\n'));

  const save = (): void => {
    const rows = splitRows(points);

    onSave({
      text: text.trim(),
      points: rows.length > 0 ? rows : undefined,
    });
  };

  return (
    <form
      className="flex flex-col gap-2 rounded-[8px] bg-control p-2"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          onCancel();
        } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          save();
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      {...formProps}>
      <label className="flex flex-col gap-1 text-[12px] text-dim">
        Words
        <textarea
          // the person asked to write by opening the form
          autoFocus
          className={FIELD}
          dir="auto"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </label>
      <label className="flex flex-col gap-1 text-[12px] text-dim">
        Points, one in each row
        <textarea
          className={FIELD}
          dir="auto"
          placeholder="What to say in your own words"
          value={points}
          onChange={(event) => {
            setPoints(event.target.value);
          }}
        />
      </label>
      <div className="flex gap-1">
        <Button
          disabled={!text.trim()}
          size="small"
          type="submit"
          variant="primary">
          Save
        </Button>
        <Button size="small" variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
        <IconButton
          className="ml-auto size-6"
          icon="trash"
          label="Remove the line"
          size={14}
          onClick={onRemove}
        />
      </div>
    </form>
  );
};

/**
 * splits a text into its rows
 * @param text text of the field
 * @returns rows with something in them
 */
function splitRows(text: string): string[] {
  return text
    .split('\n')
    .map((row) => row.trim())
    .filter(Boolean);
}

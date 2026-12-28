import { useMemo } from 'react';

import { splitWords } from '#film';
import { useFilm, useSession } from '#session';

import { Prompter } from '../components/Prompter';
import { findNextLine, listReadLines } from '../prompter/script';
import { useRecording } from '../stores/use-recording';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Line } from '#film';

import type { RecordingKind } from '../stores/settings';

/** text of the current line, or of the whole script */
export type PrompterTextProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  /** rows that are seen at once */
  rows: number;
};

/** size of the next line, as a share of the current one */
const NEXT_SIZE = 0.4;

/**
 * shows what is said now and what comes after it
 * @param props props of the component
 * @param props.rows rows that are seen at once
 * @returns rendered element
 */
export const PrompterText: FC<PrompterTextProps> = ({ rows, ...divProps }) => {
  const { film } = useFilm();
  const chosen = useSession(({ line }) => line);
  const { kind, hasPoints, textSize } = useRecording(
    ({ settings }) => settings,
  );
  const position = useRecording((state) => state.position);
  const isRead = useRecording(({ phase }) => phase === 'review');
  const lines = useMemo(
    () => listReadLines(film, kind, chosen),
    [film, kind, chosen],
  );
  const paragraphs = useMemo(
    () =>
      lines.flatMap((line) =>
        getRows(line, hasPoints).map((row, index) => ({
          id: `${line.id}-${index}`,
          words: splitWords(row, film.language),
        })),
      ),
    [lines, hasPoints, film.language],
  );
  const next = findFollower(kind, () => findNextLine(film, lines[0]?.id));

  return (
    <div className="flex flex-col items-center" {...divProps}>
      <Prompter
        paragraphs={paragraphs}
        position={isRead ? Infinity : position}
        rows={rows}
        textSize={textSize}
      />
      {next && (
        <p
          className="line-clamp-2 max-w-[640px] pt-2 text-center text-[#b4b4bb]"
          style={{ fontSize: textSize * NEXT_SIZE }}>
          <span className="mr-1.5 text-[0.75em] font-semibold">Next</span>
          <bdi className="font-script">{next.text}</bdi>
        </p>
      )}
    </div>
  );
};

/**
 * lists what is shown for a line
 * @param line line of the script
 * @param hasPoints whether a few words are enough
 * @returns its points, or its sentences when it has none
 */
function getRows(line: Line, hasPoints: boolean): string[] {
  return hasPoints && line.points ? line.points : [line.text];
}

/**
 * finds the line that is shown below the current one
 * @param kind what is recorded
 * @param find finds the next line
 * @returns line, nothing for a talk as it shows all of them
 */
function findFollower(
  kind: RecordingKind,
  find: () => Line | undefined,
): Line | undefined {
  return kind === 'talk' ? undefined : find();
}

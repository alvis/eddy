import {
  estimateSeconds,
  listMissingLines,
  splitWords,
  toSeconds,
} from '#film';

import type { Film, Line, Word } from '#film';

import type { RecordingKind } from '../stores/settings';

/** limits for the pace of a speaker, as very short takes say little about it */
const PACES = { min: 0.6, max: 1.8 };

/**
 * finds the line that is worked on
 * @param film film to look in
 * @param chosen id of the line that the person chose
 * @returns that line, else the first one that is not in the film yet
 */
export function findLine(film: Film, chosen?: string): Line | undefined {
  return (
    film.lines.find(({ id }) => id === chosen) ??
    listMissingLines(film)[0] ??
    film.lines[0]
  );
}

/**
 * lists the lines that are read in one go
 * @param film film to look in
 * @param kind what is recorded
 * @param chosen id of the line that the person chose
 * @returns the whole script for a talk, else one line, none without a script
 */
export function listReadLines(
  film: Film,
  kind: RecordingKind,
  chosen?: string,
): Line[] {
  const line = findLine(film, chosen);

  return kind === 'talk' ? film.lines : line ? [line] : [];
}

/**
 * splits lines into words that can be counted
 * @param lines lines that are read
 * @param language language of the film
 * @returns words of all lines
 */
export function listWords(lines: Line[], language?: string): Word[] {
  return lines.flatMap(({ text }) => splitWords(text, language));
}

/**
 * finds the line that is recorded after another one
 * @param film film to look in
 * @param line id of the line that is done
 * @returns next line that is not in the film, from the start when none follows
 */
export function findNextLine(film: Film, line?: string): Line | undefined {
  const missing = listMissingLines(film).filter(({ id }) => id !== line);
  const position = film.lines.findIndex(({ id }) => id === line);

  return (
    missing.find((next) => film.lines.indexOf(next) > position) ?? missing[0]
  );
}

/**
 * compares the speaker with a calm pace
 * @param film film with the takes so far
 * @returns how much longer the speaker takes, 1 before the first take
 */
export function measurePace(film: Film): number {
  const spoken = film.takes.map((take) => ({
    seconds: toSeconds(take.out - take.in, film.rate),
    planned: estimateSeconds(
      film.lines.find(({ id }) => id === take.line)?.text ?? '',
    ),
  }));
  const seconds = spoken.reduce((sum, take) => sum + take.seconds, 0);
  const planned = spoken.reduce((sum, take) => sum + take.planned, 0);

  return planned > 0
    ? Math.max(PACES.min, Math.min(seconds / planned, PACES.max))
    : 1;
}

/**
 * tells whether a line can be seen or heard in the film
 * @param film film to look in
 * @param line line of the script
 * @returns whether one of its takes is on the main lane
 */
export function isInFilm(film: Film, line: Line): boolean {
  return !listMissingLines(film).includes(line);
}

/**
 * names a recording so its file is found in the folder too
 * @param film film it belongs to
 * @param line line that is said, absent when somebody speaks freely
 * @returns name such as `Line 3, take 2`
 */
export function nameTake(film: Film, line?: Line): string {
  if (!line) {
    return 'Recording';
  }

  const takes = film.takes.filter((take) => take.line === line.id);

  return `Line ${film.lines.indexOf(line) + 1}, take ${takes.length + 1}`;
}

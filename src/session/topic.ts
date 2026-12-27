import { getPermission, TOOLS, writeTime } from '#assistant';

import { getLayout } from './layouts';
import { getScript, listMarkedWords } from './scripts';

import type { Film } from '#film';

import type { Selection, SessionState, Topic, Workspace } from './state';

/** letters of the marked words that fit beside a question */
const LONGEST_LABEL = 28;

/** names of the screens as the person sees them */
const WORKSPACES: Record<Workspace, string> = {
  write: 'Write',
  record: 'Record',
  edit: 'Edit',
  versions: 'Versions',
  review: 'Review',
};

/**
 * finds out what the person points at while asking something
 * @param state state of the store
 * @returns marked words, a line or something selected, nothing without any
 */
export function findTopic(state: SessionState): Topic | undefined {
  const { history, transcripts, marking, workspace, line, selection } = state;
  const { film } = history;

  if (workspace === 'write') {
    return describeLine(film, line);
  }

  const words = listMarkedWords(getScript(film, transcripts).words, marking);
  const [first] = words;

  if (first) {
    const text = words
      .map(({ shown }) => shown)
      .join('')
      .trim();
    const { index } = words.at(-1)!;

    return {
      label:
        text.length > LONGEST_LABEL
          ? `“${text.slice(0, LONGEST_LABEL).trimEnd()}…”`
          : `“${text}”`,
      detail: `the words ${first.index} to ${index} of ${first.source}: "${text}"`,
    };
  }

  return selection && describeSelection(film, selection);
}

/**
 * tells Eddy where the person is
 * @param state state of the store
 * @param facts what else is known
 * @param facts.topic what the question is about
 * @param facts.hasChanged whether the film is another one than Eddy knows
 * @returns a few sentences
 */
export function describeSituation(
  state: SessionState,
  facts: { topic?: Topic; hasChanged: boolean },
): string {
  const { history, frame, workspace, preferences } = state;
  const { film } = history;
  const { frames } = getLayout(film);
  const off = TOOLS.filter(
    (tool) => getPermission(preferences, tool) === 'off',
  ).map(({ name }) => name);

  return [
    `The person is on the ${WORKSPACES[workspace]} screen, with the playhead at ${writeTime(frame, film)} of ${writeTime(frames, film)}.`,
    ...(facts.topic ? [`The person means ${facts.topic.detail}.`] : []),
    ...(facts.hasChanged
      ? ['The film is not as you read it last, read it again.']
      : []),
    ...(off.length > 0
      ? [`The person switched these tools off: ${off.join(', ')}.`]
      : []),
  ].join('\n');
}

/**
 * names a line of the script
 * @param film film with the script
 * @param id line the person works on
 * @returns line, or nothing when there is none
 */
function describeLine(film: Film, id?: string): Topic | undefined {
  const index = film.lines.findIndex((line) => line.id === id);

  return index < 0
    ? undefined
    : {
        label: `Line ${index + 1}`,
        detail: `${id} of the script: "${film.lines[index]!.text}"`,
      };
}

/**
 * names something in the timeline
 * @param film film it belongs to
 * @param selection what is selected
 * @returns its name and place
 */
function describeSelection(film: Film, selection: Selection): Topic {
  const { kind, id } = selection;
  const { clips, pieces, zooms } = getLayout(film);
  const place = ({ start, end }: { start: number; end: number }): string =>
    `at ${writeTime(start, film)} to ${writeTime(end, film)}`;

  if (kind === 'piece') {
    const placed = pieces.find(({ piece }) => piece.id === id)!;

    return { label: placed.source.name, detail: `${id} ${place(placed)}` };
  }

  if (kind === 'zoom') {
    const placed = zooms.find(({ zoom }) => zoom.id === id)!;

    return { label: 'Zoom', detail: `${id} ${place(placed)}` };
  }

  if (kind === 'track') {
    const { name } = film.tracks.find((track) => track.id === id)!;

    return { label: name, detail: `the layer ${id}` };
  }

  const index = clips.findIndex(({ clip }) => clip.id === id);
  const placed = clips[index]!;

  return kind === 'join'
    ? {
        label: `Cut before clip ${index + 1}`,
        detail: `the cut at ${writeTime(placed.start, film)}`,
      }
    : {
        label: `Clip ${index + 1}`,
        detail: `the part of the film ${place(placed)}, from ${placed.source.id}`,
      };
}

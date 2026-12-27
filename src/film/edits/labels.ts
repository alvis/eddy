import type { Film } from '../types';

import type { Edit, EditOf } from './types';

type Labels = {
  [T in Edit['type']]: (film: Film, edit: EditOf<T>) => string;
};

const LABELS: Labels = {
  rename: (_, { name }) => `Renamed the film to ${name}`,
  addSource: (_, { source }) => `Imported ${source.name}`,
  addClips: (_, { clips }) =>
    clips.length === 1 ? 'Added a clip' : `Added ${clips.length} clips`,
  trimClip: () => 'Trimmed a clip',
  splitClip: () => 'Split a clip',
  moveClip: () => 'Moved a clip',
  removeClip: () => 'Removed a clip',
  cutRanges: (_, { ranges }) =>
    ranges.length === 1 ? 'Cut a pause' : `Cut ${ranges.length} pauses`,
  restoreRange: () => 'Brought a part back',
  setJoin: (_, { join }) =>
    join ? 'Set a transition' : 'Removed a transition',
  addPiece: (film, { piece }) => `Added to ${getTrackName(film, piece.track)}`,
  changePiece: (film, { piece }) =>
    `Changed ${getTrackName(film, getPieceTrack(film, piece))}`,
  removePiece: (film, { piece }) =>
    `Removed from ${getTrackName(film, getPieceTrack(film, piece))}`,
  addZoom: () => 'Added a zoom',
  changeZoom: () => 'Changed a zoom',
  removeZoom: () => 'Removed a zoom',
  addTrack: (_, { track }) => `Added the layer ${track.name}`,
  changeTrack: (film, { track }) => `Changed ${getTrackName(film, track)}`,
  removeTrack: (film, { track }) =>
    `Removed the layer ${getTrackName(film, track)}`,
  setLanguage: () => 'Changed the language',
  addLines: (_, { lines }) =>
    lines.length === 1 ? 'Added a line' : `Added ${lines.length} lines`,
  changeLine: (film, { line }) => `Changed ${getLineName(film, line)}`,
  moveLine: (film, { line }) => `Moved ${getLineName(film, line)}`,
  removeLine: (film, { line }) => `Removed ${getLineName(film, line)}`,
  addTake: (film, { take }) => `Recorded ${getLineName(film, take.line)}`,
  removeTake: (film, { take }) =>
    `Removed a take of ${getLineName(film, getTakeLine(film, take))}`,
  chooseTake: (film, { take }) =>
    `Chose a take of ${getLineName(film, getTakeLine(film, take))}`,
};

/**
 * describes a change in a few words for the history
 * @param film film before the change
 * @param edit change to describe
 * @returns short sentence such as `Split a clip`
 */
export function describeEdit<T extends Edit['type']>(
  film: Film,
  edit: EditOf<T>,
): string {
  const describe: (film: Film, edit: EditOf<T>) => string = LABELS[edit.type];

  return describe(film, edit);
}

/**
 * finds the layer of a piece
 * @param film film to look in
 * @param id piece to find, as the edit names it
 * @returns layer the piece lies on
 */
function getPieceTrack(film: Film, id: string): string {
  return film.pieces.find((piece) => piece.id === id)!.track;
}

/**
 * finds the name of a layer
 * @param film film to look in
 * @param id layer to find, as the edit names it
 * @returns name as the timeline shows it
 */
function getTrackName(film: Film, id: string): string {
  return film.tracks.find((track) => track.id === id)!.name;
}

/**
 * finds the line of a take
 * @param film film to look in
 * @param id take to find, as the edit names it
 * @returns line the take belongs to
 */
function getTakeLine(film: Film, id: string): string {
  return film.takes.find((take) => take.id === id)!.line;
}

/**
 * names a line by its position in the script
 * @param film film to look in
 * @param id line to find, as the edit names it
 * @returns name such as `line 3`
 */
function getLineName(film: Film, id: string): string {
  return `line ${film.lines.findIndex((line) => line.id === id) + 1}`;
}

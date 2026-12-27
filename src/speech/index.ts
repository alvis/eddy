export { parseHeardText } from './heard-text';
export { placeWords } from './place-words';
export { listScriptWords, readScript } from './script-view';
export { searchFootage } from './search';
export { listSourceWords } from './source-words';
export { findStretches } from './stretches';
export { TRANSCRIPT_VERSION, transcriptSchema } from './transcript';
export { changeWords, cutWords, restoreWords } from './word-edits';

export type { Sounds } from './align-sounds';
export type { HeardWord } from './heard-text';
export type { PlacedWords, Speech } from './place-words';
export type {
  MissingLine,
  Passage,
  ScriptItem,
  ScriptWord,
  Transcripts,
} from './script-view';
export type { FoundMoment } from './search';
export type { SourceWord } from './source-words';
export type { Vocabulary } from './spelling';
export type { LevelSpan } from './stretches';
export type { Scene, SpokenWord, Transcript } from './transcript';

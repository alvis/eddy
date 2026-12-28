import { z } from 'zod';

import { findTake } from '#film';
import {
  changeWords,
  cutWords,
  listScriptWords,
  readScript,
  restoreWords,
} from '#speech';

import { phraseSchema } from '../moments';
import { defineEdit } from '../tool';
import { findInScript, locate, ToolError } from '../workbench';

import type { ScriptWord } from '#speech';

import type { Phrase, Workbench } from '../workbench';

const phrasesSchema = z.object({
  phrases: z
    .array(phraseSchema)
    .min(1)
    .describe('Words that belong to one thought, several when it needs that.'),
});

/** tools that work on what is said */
export const WORD_TOOLS = [
  defineEdit({
    name: 'cut_words',
    group: 'words',
    title: 'Cut words out',
    description:
      'Cuts words out of the film, with a clean edge. The recording keeps them, so they can be brought back. Make one call for each separate thought, so the person can decide about each.',
    schema: phrasesSchema,
    plan: (bench, { phrases }) => {
      const words = findAll(bench, phrases);
      const shown = words.filter(({ clip }) => clip !== undefined);

      if (shown.length === 0) {
        throw new ToolError('These words are not in the film.');
      }

      return {
        edits: cutWords(bench.film, bench.transcripts, shown),
        title: `Cut ${count(shown)}`,
        frame: shown[0]!.frame!,
        before: join(shown),
      };
    },
  }),
  defineEdit({
    name: 'bring_back_words',
    group: 'words',
    title: 'Bring words back',
    description: 'Shows words again that were cut out of the film.',
    schema: phrasesSchema,
    plan: (bench, { phrases }) => {
      const cut = findAll(bench, phrases).filter(
        ({ clip }) => clip === undefined,
      );
      const [first] = cut;

      if (!first) {
        throw new ToolError(
          'These words are in the film already, or no clip of this recording is. Use add_clip for a recording that the film does not use.',
        );
      }

      return {
        edits: restoreWords(bench.film, bench.transcripts, cut),
        title: `Bring back ${count(cut)}`,
        frame: locate(bench.film, { source: first.source, frame: first.in }),
        after: join(cut),
      };
    },
  }),
  defineEdit({
    name: 'change_words',
    group: 'words',
    title: 'Change what is said',
    description:
      'Writes other words for a part of the film that is said already. The old words stay until the person records the new ones, so use it only when cutting cannot solve it.',
    schema: phraseSchema.extend({
      new_text: z.string().describe('What should be said instead.'),
    }),
    plan: (bench, { new_text: text, ...phrase }) => {
      const words = findInScript(bench, phrase);
      const [first] = words;

      if (!first || words.some(({ clip }) => clip !== first.clip || !clip)) {
        throw new ToolError(
          'These words have to be in the film without a cut between them. Choose fewer words.',
        );
      }

      const clip = bench.film.clips.find(({ id }) => id === first.clip)!;
      const line = findTake(bench.film, clip)?.line;

      if (line) {
        throw new ToolError(
          `These words belong to ${line} of the script. Use change_line.`,
        );
      }

      return {
        edits: changeWords(bench.film, bench.transcripts, { words, text }),
        title: `Say ${count(words)} differently`,
        frame: first.frame!,
        before: join(words),
        after: text,
      };
    },
  }),
  defineEdit({
    name: 'cut_fillers',
    group: 'words',
    title: 'Cut the fillers',
    description:
      'Cuts every filler such as "um" and every word that was said twice by accident, in the whole film at once.',
    permission: 'does',
    schema: z.object({}),
    plan: (bench) => {
      const { film, transcripts } = bench;
      const fillers = listScriptWords(readScript(film, transcripts)).filter(
        ({ isFiller, clip }) => isFiller && clip !== undefined,
      );

      if (fillers.length === 0) {
        throw new ToolError('There are no fillers left in the film.');
      }

      return {
        edits: cutWords(film, transcripts, fillers),
        title:
          fillers.length === 1
            ? 'Cut a filler'
            : `Cut ${fillers.length} fillers`,
        frame: fillers[0]!.frame!,
      };
    },
  }),
];

/**
 * finds the words of several phrases
 * @param bench film with its transcripts
 * @param phrases words as Claude names them
 * @returns words of the script
 */
function findAll(bench: Workbench, phrases: Phrase[]): ScriptWord[] {
  return phrases.flatMap((phrase) => findInScript(bench, phrase));
}

/**
 * counts words
 * @param words words to count
 * @returns such as `6 words`
 */
function count(words: ScriptWord[]): string {
  return words.length === 1 ? 'a word' : `${words.length} words`;
}

/**
 * writes words as a text
 * @param words words in their order
 * @returns text without spaces around it
 */
function join(words: ScriptWord[]): string {
  return words
    .map(({ shown }) => shown)
    .join('')
    .trim();
}

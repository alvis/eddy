import { applyEdits } from '#film';

import { film as launch } from '../../film/fixtures';

/** film with three lines, of which the first and the last can be heard */
export const film = applyEdits(launch, [
  { type: 'setLanguage', language: 'en' },
  {
    type: 'addLines',
    lines: [
      { text: 'Every week I lost a morning.' },
      { text: 'Now it takes one message.', points: ['one message'] },
      { text: 'Try it.' },
    ],
  },
  {
    type: 'addTake',
    take: { line: 'line-1', source: 'source-1', in: 90, out: 210 },
  },
  {
    type: 'addTake',
    take: { line: 'line-3', source: 'source-1', in: 290, out: 410 },
  },
]);

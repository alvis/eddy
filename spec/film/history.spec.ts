import { describe, expect, it } from 'vitest';

import {
  applyEdit,
  applyEdits,
  describeEdit,
  redo,
  recordStep,
  startHistory,
  undo,
} from '#film';

import { film } from './fixtures';

import type { Edit } from '#film';

const teaser = applyEdit(film, { type: 'rename', name: 'Teaser' });
const step = { label: 'Renamed', author: 'you' } as const;

describe('fn:recordStep', () => {
  it('should take a change back and make it again', () => {
    const changed = recordStep(startHistory(film), teaser, step);

    const undone = undo(changed);

    expect(undone.film).toBe(film);
    expect(undone.undone).toEqual(changed.done);
    expect(redo(undone)).toEqual(changed);
  });

  it('should forget undone changes after a new one', () => {
    const undone = undo(recordStep(startHistory(film), teaser, step));

    const result = recordStep(undone, teaser, { ...step, author: 'eddy' });

    expect(result.undone).toEqual([]);
    expect(result.done).toHaveLength(1);
  });

  it('should ignore a change that changes nothing', () => {
    const history = startHistory(film);

    expect(recordStep(history, film, step)).toBe(history);
  });

  it('should stay when there is nothing to undo or redo', () => {
    const history = startHistory(film);

    expect(undo(history)).toBe(history);
    expect(redo(history)).toBe(history);
  });
});

describe('fn:describeEdit', () => {
  const piece = {
    track: 'screen-1',
    source: 'source-2',
    clip: 'clip-1',
    at: 100,
    length: 50,
    in: 0,
  };
  const zoom = { clip: 'clip-1', at: 100, length: 30, scale: 2, x: 0, y: 0 };
  const layered = applyEdits(film, [{ type: 'addPiece', piece }]);
  const range = { in: 0, out: 10 };
  const newClip = { source: 'source-1', ...range };

  it.each<[Edit, string]>([
    [{ type: 'rename', name: 'Teaser' }, 'Teaser'],
    [{ type: 'addSource', source: film.sources[0]! }, 'talk.mov'],
    [{ type: 'addClips', clips: [newClip] }, 'a clip'],
    [{ type: 'addClips', clips: [newClip, newClip] }, '2 clips'],
    [{ type: 'trimClip', clip: 'clip-1', range }, 'Trimmed'],
    [{ type: 'splitClip', clip: 'clip-1', at: 120 }, 'Split'],
    [{ type: 'moveClip', clip: 'clip-1', index: 1 }, 'Moved'],
    [{ type: 'removeClip', clip: 'clip-1' }, 'Removed'],
    [{ type: 'cutRanges', source: 'source-1', ranges: [range] }, 'a pause'],
    [
      { type: 'cutRanges', source: 'source-1', ranges: [range, range] },
      '2 pauses',
    ],
    [
      { type: 'setJoin', clip: 'clip-2', join: { kind: 'push', frames: 9 } },
      'Set a transition',
    ],
    [{ type: 'setJoin', clip: 'clip-2' }, 'Removed a transition'],
    [{ type: 'restoreRange', clip: 'clip-1', range }, 'part back'],
    [{ type: 'addPiece', piece }, 'Screen'],
    [{ type: 'changePiece', piece: 'piece-1', change: {} }, 'Screen'],
    [{ type: 'removePiece', piece: 'piece-1' }, 'Screen'],
    [{ type: 'addZoom', zoom }, 'Added a zoom'],
    [{ type: 'changeZoom', zoom: 'zoom-1', change: {} }, 'Changed a zoom'],
    [{ type: 'removeZoom', zoom: 'zoom-1' }, 'Removed a zoom'],
    [{ type: 'addTrack', track: { kind: 'room', name: 'Room' } }, 'Room'],
    [{ type: 'changeTrack', track: 'voice', change: {} }, 'Voice'],
    [{ type: 'removeTrack', track: 'music-1' }, 'Music'],
  ])('should name what %o changed', (edit, words) => {
    expect(describeEdit(layered, edit)).toContain(words);
  });
});

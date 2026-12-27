import { createElement } from 'react';

import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { useRecordingStore } from '../../../src/features/recording/stores/use-recording';

import type { FC } from 'react';

describe('fn:useRecordingStore', () => {
  it('should explain that a recording desk is needed', () => {
    const Lost: FC = () => useRecordingStore().getState().phase;

    expect(() => renderToString(createElement(Lost))).toThrow('recording desk');
  });
});

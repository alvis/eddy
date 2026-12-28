import { createElement } from 'react';

import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { useSessionStore } from '#session';

import type { FC } from 'react';

describe('fn:useSessionStore', () => {
  it('should explain that a film has to be open', () => {
    const Lost: FC = () => useSessionStore().getState().id;

    expect(() => renderToString(createElement(Lost))).toThrow('open film');
  });
});

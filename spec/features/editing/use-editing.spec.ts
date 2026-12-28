import { createElement } from 'react';

import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { useEditingStore } from '../../../src/features/editing/hooks/useEditing';

import type { FC } from 'react';

describe('fn:useEditingStore', () => {
  it('should explain that a film has to be open', () => {
    const Lost: FC = () => useEditingStore().getState().id;

    expect(() => renderToString(createElement(Lost))).toThrow('open film');
  });
});

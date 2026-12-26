import { describe, expect, it } from 'vitest';

import { CALL_NAMES, getChannel, getPreviewUrl } from '#bridge';

describe('fn:getChannel', () => {
  it('should give every call a channel of its own', () => {
    const channels = CALL_NAMES.map((name) => getChannel(name));

    expect(channels).toContain('eddy:exportFilm');
    expect(new Set(channels).size).toBe(CALL_NAMES.length);
  });
});

describe('fn:getPreviewUrl', () => {
  it('should name the source and the file', () => {
    expect(getPreviewUrl('abc', 'strip.jpg')).toBe(
      'eddy-media://preview/abc/strip.jpg',
    );
  });
});

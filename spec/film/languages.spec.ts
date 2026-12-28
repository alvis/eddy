import { describe, expect, it } from 'vitest';

import { listLanguages } from '#film';

describe('fn:listLanguages', () => {
  it('should name every language the way its speakers do', () => {
    const languages = listLanguages();
    const names = Object.fromEntries(
      languages.map(({ code, name }) => [code, name]),
    );

    expect(names).toMatchObject({
      en: 'English',
      es: 'Español',
      ja: '日本語',
      ar: 'العربية',
    });
    // a code without a name would be shown as it is
    expect(languages.filter(({ code, name }) => code === name)).toEqual([]);
    expect(new Set(Object.keys(names)).size).toBe(languages.length);
  });
});

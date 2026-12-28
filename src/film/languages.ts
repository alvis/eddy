/** language with the name its speakers use */
export interface Language {
  code: string;
  name: string;
}

/** languages that can be chosen, any other works when none is chosen */
const LANGUAGES = [
  'en',
  'es',
  'fr',
  'de',
  'it',
  'pt',
  'pt-BR',
  'nl',
  'ca',
  'gl',
  'eu',
  'zh-Hans',
  'zh-Hant',
  'yue',
  'ja',
  'ko',
  'vi',
  'th',
  'lo',
  'km',
  'my',
  'id',
  'ms',
  'jv',
  'fil',
  'mn',
  'ar',
  'he',
  'fa',
  'ur',
  'ps',
  'ku',
  'hi',
  'bn',
  'pa',
  'gu',
  'mr',
  'ta',
  'te',
  'kn',
  'ml',
  'si',
  'ne',
  'da',
  'sv',
  'nb',
  'is',
  'fi',
  'et',
  'lv',
  'lt',
  'pl',
  'cs',
  'sk',
  'hu',
  'ro',
  'bg',
  'mk',
  'sr',
  'hr',
  'bs',
  'sl',
  'sq',
  'el',
  'tr',
  'uk',
  'ru',
  'be',
  'hy',
  'ka',
  'az',
  'kk',
  'ky',
  'uz',
  'tg',
  'sw',
  'am',
  'ha',
  'yo',
  'ig',
  'zu',
  'xh',
  'af',
  'so',
  'rw',
  'ga',
  'cy',
  'gd',
  'mt',
  'lb',
];

/**
 * lists the languages a film can be spoken in
 * @returns languages by their own names
 */
export function listLanguages(): Language[] {
  return LANGUAGES.map((code) => ({ code, name: nameLanguage(code) }));
}

/**
 * finds the name that the speakers of a language use
 * @param code code such as `yue`
 * @returns name with a large first letter, such as `Español`
 */
function nameLanguage(code: string): string {
  const names = new Intl.DisplayNames([code, 'en'], { type: 'language' });
  const name = names.of(code)!;

  return `${name.charAt(0).toLocaleUpperCase(code)}${name.slice(1)}`;
}

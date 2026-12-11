/**
 * The app's languages. The picker lives in Settings › Language; every page
 * reads the choice through useLanguage().
 *
 * `locale` keeps digits 0–9 in every language (`-u-nu-latn`): Bengali would
 * otherwise print its own digits, and truck numbers, ₹ and km stay in 0–9
 * everywhere.
 */
export const LANGUAGES = [
  { id: 'en', name: 'English', hint: 'English', htmlLang: 'en', locale: 'en-IN' },
  {
    id: 'hinglish',
    name: 'Hinglish',
    hint: 'Hindi in English letters',
    htmlLang: 'hi-Latn',
    locale: 'en-IN',
  },
  { id: 'hi', name: 'हिन्दी', hint: 'Hindi', htmlLang: 'hi', locale: 'hi-IN-u-nu-latn' },
  { id: 'bn', name: 'বাংলা', hint: 'Bengali', htmlLang: 'bn', locale: 'bn-IN-u-nu-latn' },
];

export const DEFAULT_LANGUAGE = 'en';

/** The language record for an id; anything unknown is the default. */
export function languageOf(id) {
  return LANGUAGES.find((l) => l.id === id) || LANGUAGES[0];
}

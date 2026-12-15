import { createContext, useContext } from 'react';
import { DEFAULT_LANGUAGE, languageOf } from '../i18n/languages';

/**
 * languageContext — the app language picked in Settings › Language. Lives in
 * its own module so LanguageProvider keeps a single export
 * (react-refresh/only-export-components).
 */
const LanguageContext = createContext(null);

const noop = () => {};

// Outside the provider (tests, public pages) every page reads English.
const FALLBACK = {
  lang: DEFAULT_LANGUAGE,
  language: languageOf(DEFAULT_LANGUAGE),
  setLanguage: noop,
};

export function useLanguage() {
  return useContext(LanguageContext) || FALLBACK;
}

export default LanguageContext;

import { useEffect, useMemo, useState } from 'react';
import LanguageContext from './languageContext';
import { languageOf } from '../i18n/languages';
import { getPref, setPref } from '../utils/session';

const PREF_KEY = 'appLanguage';

/**
 * Holds the app language. The choice is kept on this device (session prefs)
 * and survives sign-out, like the driver app's.
 */
export default function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => languageOf(getPref(PREF_KEY)).id);

  // The document's lang drives screen readers and font fallback for हिन्दी/বাংলা.
  useEffect(() => {
    document.documentElement.lang = languageOf(lang).htmlLang;
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      language: languageOf(lang),
      setLanguage: (next) => {
        const id = languageOf(next).id;
        setPref(PREF_KEY, id);
        setLang(id);
      },
    }),
    [lang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

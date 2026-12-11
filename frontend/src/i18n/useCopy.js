import { useLanguage } from '../contexts/languageContext';
import { translate } from './translate';

/**
 * A page's words in the app language: `const { t } = useCopy(DIGEST_COPY)`,
 * then `t('title')` or `t('ofTrucks', { n: 126 })`.
 */
export default function useCopy(copy) {
  const { lang, language } = useLanguage();
  return {
    lang,
    locale: language.locale,
    t: (key, vars) => translate(copy, lang, key, vars),
  };
}

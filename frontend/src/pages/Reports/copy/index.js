import { translate } from '@/i18n/translate';
import en from './en';
import hinglish from './hinglish';
import hi from './hi';
import bn from './bn';

/** The Reports hub's words in every app language (see i18n/translate). */
const REPORTS_COPY = { en, hinglish, hi, bn };

/**
 * English words for code that runs outside a component (a file that is
 * downloaded, a unit test). The pure report models take `t` as their last
 * argument and fall back to this, so a sheet stays English in every language.
 */
export const enT = (key, vars) => translate(REPORTS_COPY, 'en', key, vars);

export default REPORTS_COPY;

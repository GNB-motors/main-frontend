import { useState } from 'react';
import { LANGUAGES } from '../../i18n/languages';
import { useLanguage } from '../../contexts/languageContext';
import { SectionHead } from './settingsAtoms';

/** A line in each language, so a reader who knows only one still finds it. */
const SAMPLE = {
  en: "Yesterday's work · Waiting on you",
  hinglish: 'Kal ka kaam · Aapka intezaar',
  hi: 'कल का काम · आपका इंतज़ार',
  bn: 'গতকালের কাজ · আপনার অপেক্ষায়',
};
const SAVE = { en: 'Save', hinglish: 'Save karo', hi: 'सेव करें', bn: 'সেভ করুন' };
const SAVED = {
  en: 'Saved. The Daily report, Papers and Reports now use this language.',
  hinglish: 'Save ho gaya. Ab Daily report, Papers aur Reports isi bhasha mein hain.',
  hi: 'सेव हो गया। अब दैनिक रिपोर्ट, काग़ज़ और रिपोर्ट इसी भाषा में हैं।',
  bn: 'সেভ হয়েছে। এখন দৈনিক রিপোর্ট, কাগজপত্র আর রিপোর্ট এই ভাষায়।',
};

/** Settings › Language: the one place the app language is picked. */
export function LanguageSetting() {
  const { lang, setLanguage } = useLanguage();
  const [picked, setPicked] = useState(lang);
  const [saved, setSaved] = useState(false);

  return (
    <div className="stx-lang">
      <SectionHead
        id="stx-sec-language"
        title="Language · भाषा · ভাষা"
        desc="Pick the language for the Daily report, Papers and Reports. Other pages, and every downloaded or emailed file, currently use English. You can change it any time. Numbers stay 0–9 and truck numbers stay as written."
      />
      <fieldset className="stx-lang-list">
        <legend className="sr-only">App language</legend>
        {LANGUAGES.map((l) => (
          <label key={l.id} className="stx-lang-option" data-picked={l.id === picked || undefined}>
            <input
              type="radio"
              name="app-language"
              aria-label={l.name}
              value={l.id}
              checked={l.id === picked}
              onChange={() => {
                setPicked(l.id);
                setSaved(false);
              }}
            />
            <span className="stx-lang-text">
              <span className="stx-lang-name" lang={l.htmlLang}>
                {l.name}
              </span>
              <span className="stx-lang-sample" lang={l.htmlLang}>
                {SAMPLE[l.id]}
              </span>
            </span>
            <span className="stx-lang-hint">{l.hint}</span>
          </label>
        ))}
      </fieldset>
      <div className="stx-lang-foot">
        {saved ? (
          <p className="stx-lang-saved" role="status">
            {SAVED[lang]}
          </p>
        ) : null}
        <button
          type="button"
          className="stx-lang-save"
          disabled={picked === lang && saved}
          onClick={() => {
            setLanguage(picked);
            setSaved(true);
          }}
        >
          {SAVE[picked]}
        </button>
      </div>
    </div>
  );
}

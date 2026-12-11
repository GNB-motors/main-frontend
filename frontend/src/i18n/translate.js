/**
 * One page's words in every language: `{ en: {...}, hinglish: {...}, hi: {...}, bn: {...} }`,
 * the same keys in each. A key missing from a language falls back to English,
 * and a key missing everywhere prints itself, so a gap is visible, never blank.
 *
 * `{name}` placeholders are filled from `vars`.
 */
export function translate(copy, lang, key, vars) {
  const text = copy?.[lang]?.[key] ?? copy?.en?.[key] ?? key;
  if (!vars) return text;
  return String(text).replace(/\{(\w+)\}/g, (match, name) =>
    vars[name] == null ? match : String(vars[name]),
  );
}

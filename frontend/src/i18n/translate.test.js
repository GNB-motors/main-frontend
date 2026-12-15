import { describe, expect, it } from 'vitest';
import { translate } from './translate';
import { languageOf } from './languages';

const COPY = {
  en: { hello: 'Hello {name}', only: 'English only' },
  hi: { hello: 'नमस्ते {name}' },
};

describe('translate', () => {
  it('reads the picked language and fills placeholders', () => {
    expect(translate(COPY, 'hi', 'hello', { name: 'Ravi' })).toBe('नमस्ते Ravi');
  });

  it('falls back to English for a key the language lacks', () => {
    expect(translate(COPY, 'hi', 'only')).toBe('English only');
  });

  it('prints the key when no language has it', () => {
    expect(translate(COPY, 'bn', 'missing')).toBe('missing');
  });

  it('leaves a placeholder without a value as written', () => {
    expect(translate(COPY, 'en', 'hello')).toBe('Hello {name}');
    expect(translate(COPY, 'en', 'hello', {})).toBe('Hello {name}');
  });
});

describe('languageOf', () => {
  it('knows the four languages and defaults to English', () => {
    expect(languageOf('bn').name).toBe('বাংলা');
    expect(languageOf('xx').id).toBe('en');
  });
});

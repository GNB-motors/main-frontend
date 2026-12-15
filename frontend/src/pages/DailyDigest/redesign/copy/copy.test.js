import { describe, expect, it } from 'vitest';
import DIGEST_COPY from './index';

const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('Daily report copy', () => {
  const keys = Object.keys(DIGEST_COPY.en).sort();

  it.each(['hinglish', 'hi', 'bn'])('%s has every English key and no extra ones', (lang) => {
    expect(Object.keys(DIGEST_COPY[lang]).sort()).toEqual(keys);
  });

  it.each(['hinglish', 'hi', 'bn'])('%s keeps the same placeholders as English', (lang) => {
    keys.forEach((key) => {
      expect([key, placeholders(DIGEST_COPY[lang][key])]).toEqual([
        key,
        placeholders(DIGEST_COPY.en[key]),
      ]);
    });
  });
});

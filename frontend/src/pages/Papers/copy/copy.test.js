import { describe, expect, it } from 'vitest';
import PAPERS_COPY from './index';

const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('Papers board copy', () => {
  const keys = Object.keys(PAPERS_COPY.en).sort();

  it.each(['hinglish', 'hi', 'bn'])('%s has every English key and no extra ones', (lang) => {
    expect(Object.keys(PAPERS_COPY[lang]).sort()).toEqual(keys);
  });

  it.each(['hinglish', 'hi', 'bn'])('%s keeps the same placeholders as English', (lang) => {
    keys.forEach((key) => {
      expect([key, placeholders(PAPERS_COPY[lang][key])]).toEqual([
        key,
        placeholders(PAPERS_COPY.en[key]),
      ]);
    });
  });
});

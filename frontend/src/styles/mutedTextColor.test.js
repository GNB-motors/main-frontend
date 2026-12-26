import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `--muted` is a surface (a very light grey, nearly the page itself). Words
 * painted with it cannot be read; the grey for words is `--muted-foreground`.
 */
const SRC = path.resolve(__dirname, '..');
const MUTED_TEXT = /(?<![-\w])color\s*[:=]\s*["'{]*\s*var\(\s*--muted\s*[,)]/;

const sourceFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(css|jsx?)$/.test(entry.name) && !/\.test\.jsx?$/.test(entry.name) ? [full] : [];
  });

describe('the colour of words', () => {
  it('knows a text colour from a background', () => {
    expect(MUTED_TEXT.test('color: var(--muted, var(--muted-foreground));')).toBe(true);
    expect(MUTED_TEXT.test("style={{ color: 'var(--muted)' }}")).toBe(true);
    expect(MUTED_TEXT.test('background-color: var(--muted);')).toBe(false);
    expect(MUTED_TEXT.test('color: var(--muted-foreground);')).toBe(false);
    expect(MUTED_TEXT.test('--color-muted: var(--muted);')).toBe(false);
  });

  it('never paints words with the muted surface', () => {
    const found = sourceFiles(SRC).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, index) =>
          MUTED_TEXT.test(line) ? [`${path.relative(SRC, file)}:${index + 1}`] : [],
        ),
    );
    expect(found).toEqual([]);
  });
});

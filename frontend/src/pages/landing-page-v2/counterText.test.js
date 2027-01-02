import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import counterText from './counterText.js';
import restingCounterText from './restingCounterText.js';

const HERE = __dirname;

// Every <span data-count="…"> in the marketing pages, with the text it carries.
function countersInSource() {
  const SPAN = /<span data-count="(\d+)"([^>]*)>\s*([^<]*?)\s*<\/span>/g;
  const attr = (attrs, name) => new RegExp(`${name}="([^"]*)"`).exec(attrs)?.[1] ?? '';
  return readdirSync(HERE, { recursive: true })
    .filter((file) => file.endsWith('.jsx'))
    .flatMap((file) =>
      [...readFileSync(path.join(HERE, file), 'utf8').matchAll(SPAN)].map((match) => ({
        file,
        count: Number(match[1]),
        prefix: attr(match[2], 'data-prefix'),
        suffix: attr(match[2], 'data-suffix'),
        text: match[3],
      })),
    );
}

describe('counterText', () => {
  it('formats the value with Indian digit grouping', () => {
    expect(counterText(1240)).toBe('1,240');
    expect(counterText(123456)).toBe('1,23,456');
    expect(counterText(0)).toBe('0');
  });

  it('adds the prefix and suffix exactly as given', () => {
    expect(counterText(1240, { suffix: ' vehicles' })).toBe('1,240 vehicles');
    expect(counterText(98, { suffix: '%' })).toBe('98%');
    expect(counterText(329, { prefix: '₹' })).toBe('₹329');
  });

  it('rounds a value part-way through a count-up', () => {
    expect(counterText(11.6, { suffix: ' → 1' })).toBe('12 → 1');
  });
});

describe('restingCounterText', () => {
  const span = (attrs) => {
    const el = document.createElement('span');
    Object.entries(attrs).forEach(([name, value]) => el.setAttribute(name, value));
    return el;
  };

  it('is zero with the counter’s own prefix and suffix', () => {
    expect(restingCounterText(span({ 'data-count': '1240', 'data-suffix': ' vehicles' }))).toBe(
      '0 vehicles',
    );
    expect(restingCounterText(span({ 'data-count': '329', 'data-prefix': '₹' }))).toBe('₹0');
    expect(restingCounterText(span({ 'data-count': '8' }))).toBe('0');
  });
});

describe('the count-up metrics in the page source', () => {
  const counters = countersInSource();

  it('finds them', () => {
    expect(counters.length).toBeGreaterThanOrEqual(24);
  });

  // The prerendered HTML is what a crawler reads; a counter left on its zero
  // text would publish "0 vehicles".
  it.each(counters)('$file carries the finished value "$text"', (counter) => {
    const finished = counterText(counter.count, counter).trim();
    expect(counter.text).toBe(finished);
  });
});

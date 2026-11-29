import { describe, expect, it } from 'vitest';
import { tagOptions, tagRefFor } from './tagOptions';

const tags = [
  { _id: 'b', path: 'COST/TOLL/FASTAG', label: 'FASTag', depth: 2 },
  { _id: 'a', path: 'COST/TOLL', label: 'Toll', depth: 1 },
  { _id: 'c', path: 'COST/PARKING', label: 'Parking', depth: 1, hidden: true },
];

describe('tagOptions', () => {
  it('sorts by path, indents children and drops hidden tags', () => {
    const options = tagOptions(tags);
    expect(options.map((o) => o.value)).toEqual(['COST/TOLL', 'COST/TOLL/FASTAG']);
    expect(options[1].label.startsWith('  ')).toBe(true);
  });

  it('builds the TagRef for a path', () => {
    expect(tagRefFor(tags, 'COST/TOLL')).toEqual({ tagId: 'a', path: 'COST/TOLL' });
    expect(tagRefFor(tags, null)).toBeNull();
  });
});

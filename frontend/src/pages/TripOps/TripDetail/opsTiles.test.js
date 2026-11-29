import { describe, expect, it } from 'vitest';
import { opsTiles } from './opsTiles';

const summary = {
  loadCount: 2,
  tonnes: { value: 24.5, known: 1, unknown: 1 },
  freight: { value: null, known: 0, unknown: 2 },
  costs: { value: 5000, basis: 'ACTUAL' },
  margin: { value: null, basis: 'UNKNOWN', missing: ['revenue'] },
  papersMissing: 3,
};

describe('opsTiles', () => {
  it('shows only the tiles whose feature is on', () => {
    expect(opsTiles(summary, { loadsOn: true, costsOn: false }).map((t) => t.id)).toEqual([
      'loads',
      'tonnes',
      'freight',
      'papers',
    ]);
    expect(opsTiles(summary, { loadsOn: false, costsOn: true }).map((t) => t.id)).toEqual([
      'costs',
      'margin',
    ]);
  });

  it('never turns an unknown into 0', () => {
    const tiles = opsTiles(summary, { loadsOn: true, costsOn: true });
    const freight = tiles.find((t) => t.id === 'freight');
    expect(freight).toMatchObject({
      value: '—',
      unknown: true,
      note: 'No rate or quantity recorded yet',
    });
    const margin = tiles.find((t) => t.id === 'margin');
    expect(margin).toMatchObject({ value: '—', note: 'Missing: revenue' });
    const tonnes = tiles.find((t) => t.id === 'tonnes');
    expect(tonnes).toMatchObject({
      value: '24.5 t',
      estimated: true,
      note: 'Known on 1 of 2 loads',
    });
    expect(tiles.find((t) => t.id === 'papers')).toMatchObject({ value: '3', bad: true });
  });
});

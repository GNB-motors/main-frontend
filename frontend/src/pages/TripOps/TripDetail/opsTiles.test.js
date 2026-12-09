import { describe, expect, it } from 'vitest';
import { opsTiles } from './opsTiles';

const summary = {
  loadCount: 2,
  tonnes: { value: 24.5, known: 1, unknown: 1 },
  freight: { value: null, known: 0, unknown: 2 },
  costs: { value: 5000, basis: 'ACTUAL' },
  margin: { value: null, basis: 'UNKNOWN', missing: ['revenue'] },
  papers: { value: 3, known: 2, unknown: 0, notChecked: 0 },
};

describe('opsTiles', () => {
  it('shows a dash for papers when there are no loads, even if the inactive pack read reports loading', () => {
    const papers = opsTiles(
      { ...summary, loadCount: 0, papers: { value: null, known: 0, unknown: 0 } },
      { loadsOn: true, costsOn: false, loadsLoading: false, packsLoading: true },
    ).find((tile) => tile.id === 'papers');
    expect(papers).toMatchObject({
      value: '—',
      unknown: true,
      loading: false,
      note: 'Document pack not checked',
    });
  });

  it('shows loading only while loads or their document packs are being fetched', () => {
    const pending = { ...summary, papers: null };
    expect(
      opsTiles({ ...pending, loadCount: null }, { loadsOn: true, loadsLoading: true }).find(
        (tile) => tile.id === 'papers',
      ).loading,
    ).toBe(true);
    expect(
      opsTiles(pending, { loadsOn: true, packsLoading: true }).find((tile) => tile.id === 'papers')
        .loading,
    ).toBe(true);
    expect(
      opsTiles(pending, { loadsOn: true, packsLoading: false }).find((tile) => tile.id === 'papers')
        .loading,
    ).toBe(false);
  });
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

  it('shows partial papers as partial, and never "Pack complete" while a pack is unknown', () => {
    const tile = (papers) =>
      opsTiles({ ...summary, papers }, { loadsOn: true, costsOn: false }).find(
        (t) => t.id === 'papers',
      );
    expect(tile({ value: 2, known: 1, unknown: 1, notChecked: 1 })).toMatchObject({
      value: '2',
      estimated: true,
      note: 'At least this many · checked on 1 of 2 loads',
    });
    expect(tile({ value: 0, known: 1, unknown: 1, notChecked: 1 })).toMatchObject({
      value: '—',
      unknown: true,
      note: 'None missing on 1 of 2 loads; the rest not checked',
    });
    expect(tile({ value: 0, known: 2, unknown: 0, notChecked: 0 })).toMatchObject({
      value: '0',
      note: 'Pack complete',
    });
  });
});

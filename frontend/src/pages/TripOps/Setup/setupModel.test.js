import { describe, expect, it } from 'vitest';
import {
  billOnText,
  matchedOnText,
  packRow,
  packScopeText,
  packsBody,
  rateCardRow,
  rateFormBody,
  rateFormErrors,
  rateText,
  tagTree,
  visibleTabs,
} from './setupModel';

describe('setup tabs', () => {
  it('shows a tab when any of its flags is on', () => {
    expect(visibleTabs((f) => f === 'tripCosts').map((t) => t.id)).toEqual(['tags']);
    expect(visibleTabs((f) => f === 'tripLoads').map((t) => t.id)).toEqual([
      'rates',
      'packs',
      'tags',
    ]);
  });
});

describe('rate cards', () => {
  it('labels a blank bill-on as the default and reads the match level in words', () => {
    expect(billOnText(null)).toBe('Loaded quantity (default)');
    expect(billOnText('MIN')).toBe('Smaller of loaded and delivered');
    expect(matchedOnText('PARTY_MATERIAL')).toBe('Freight payer and material, on any lane');
    expect(rateText(840, 'PER_MT')).toBe('₹840 per tonne');
    expect(rateText(null, 'PER_MT')).toBe('—');
  });

  it('reads a card with no lane or material as any lane, any material', () => {
    const row = rateCardRow({
      _id: 'r1',
      party: { name: 'Ultratech' },
      rate: 900,
      unit: 'PER_MT',
      effectiveFrom: '2026-11-01T00:00:00Z',
    });
    expect(row).toMatchObject({
      payer: 'Ultratech',
      lane: 'Any lane',
      material: 'Any material',
      billOnDefault: true,
    });
    expect(row.effective).toMatch(/– now$/);
  });

  it('checks the form and leaves empty options out of the body', () => {
    expect(rateFormErrors({ partyId: '', rate: '0', unit: 'PER_MT', effectiveFrom: '' })).toEqual({
      partyId: expect.any(String),
      rate: expect.any(String),
      effectiveFrom: expect.any(String),
    });
    const body = rateFormBody({
      partyId: 'p1',
      material: ' coal ',
      materialPath: '',
      routeId: '',
      rate: '840',
      unit: 'PER_MT',
      billOn: '',
      effectiveFrom: '2026-12-01',
    });
    expect(body).toEqual({
      partyId: 'p1',
      material: 'COAL',
      rate: 840,
      unit: 'PER_MT',
      effectiveFrom: '2026-11-30T18:30:00.000Z',
    });
  });
});

describe('document packs', () => {
  const defaults = [
    {
      source: 'DEFAULT',
      name: 'Coal',
      materialPath: 'MATERIAL/COAL',
      beforeGateOut: ['DOC_KIND/DO'],
      atDelivery: ['DOC_KIND/POD'],
    },
  ];

  it('describes a pack in words and marks defaults', () => {
    expect(packScopeText({ materialPath: 'MATERIAL/COAL', state: 'JH' })).toBe(
      'Coal · Jharkhand · any freight payer',
    );
    expect(packRow(defaults[0])).toMatchObject({
      isDefault: true,
      before: ['Do'],
      atDelivery: ['Pod'],
    });
  });

  it('saving a default pack makes it the org’s own, and an edit keeps its rev', () => {
    const form = {
      name: 'Coal',
      materialPath: 'MATERIAL/COAL',
      state: '',
      partyId: '',
      beforeGateOut: ['DOC_KIND/DO', 'DOC_KIND/EWB'],
      atDelivery: ['DOC_KIND/POD'],
    };
    expect(packsBody(defaults, defaults[0], form).packs).toEqual([
      expect.objectContaining({
        name: 'Coal',
        materialPath: 'MATERIAL/COAL',
        beforeGateOut: ['DOC_KIND/DO', 'DOC_KIND/EWB'],
      }),
    ]);
    const own = [
      {
        _id: 'p1',
        rev: 2,
        source: 'ORG',
        name: 'Coal',
        materialPath: 'MATERIAL/COAL',
        beforeGateOut: [],
        atDelivery: [],
      },
    ];
    const body = packsBody([...defaults, ...own], own[0], form);
    expect(body.packs).toHaveLength(1);
    expect(body.packs[0]).toMatchObject({ _id: 'p1', rev: 2 });
  });
});

describe('tag tree', () => {
  it('sorts by path, counts children and stops sub-tags at three levels', () => {
    const tree = tagTree([
      { _id: 'b', path: 'COST/TOLL/FASTAG', depth: 2, parentId: 'a' },
      { _id: 'a', path: 'COST/TOLL', depth: 1, parentId: null },
      { _id: 'c', path: 'COST/TOLL/FASTAG/X', depth: 3, parentId: 'b' },
    ]);
    expect(tree.map((t) => t._id)).toEqual(['a', 'b', 'c']);
    expect(tree[0].children).toBe(1);
    expect(tree[2].canAddChild).toBe(false);
  });
});

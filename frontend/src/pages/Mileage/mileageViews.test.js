import { describe, expect, it } from 'vitest';
import { hubAccess, hubView } from './mileageViews';

const access = (role = 'OWNER', off = []) => hubAccess((key) => !off.includes(key), role);
const open = (query, rights = access()) => hubView(new URLSearchParams(query), rights);

describe('hubView', () => {
  it('keeps the tabs and views where they were', () => {
    expect(open('').views.map((view) => view.label)).toEqual([
      'By truck',
      'Full tank to full tank',
      'Used vs expected',
    ]);
    expect(open('tab=live').views.map((view) => view.label)).toEqual([
      'Fill records',
      'Pump ledger',
      'Bill vs engine',
    ]);
  });

  it.each([
    ['', 'mileage', 'vehicles'],
    ['basis=cycles', 'mileage', 'vehicles'],
    ['tab=mileage&view=vehicles&search=WB01ZZ0001', 'mileage', 'vehicles'],
    ['tab=mileage&view=expected&truck=WB01ZZ0001', 'mileage', 'expected'],
    ['tab=mileage&view=models', 'mileage', 'vehicles'],
    ['subtab=completed', 'mileage', 'completed'],
    ['tab=performance', 'mileage', 'vehicles'],
    ['tab=live&subtab=pumps', 'live', 'pumps'],
    ['tab=reconciliation&view=ecu', 'live', 'ecu'],
    ['tab=reconciliation&view=flagged', 'live', 'stream'],
  ])('opens %s on %s, %s', (query, tab, view) => {
    expect(open(query)).toMatchObject({ activeTab: tab, view });
  });

  it('gives a viewer without Mileage the fills and the completed cycles', () => {
    const rights = access('DRIVER', ['vehicleActivity']);
    expect(open('', rights)).toMatchObject({ activeTab: 'live', view: 'stream' });
    expect(open('', rights).views.map((view) => view.key)).toEqual(['stream', 'completed']);
    expect(open('subtab=completed', rights)).toMatchObject({
      activeTab: 'live',
      view: 'completed',
    });
  });
});

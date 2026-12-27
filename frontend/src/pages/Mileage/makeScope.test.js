import { describe, expect, it } from 'vitest';
import { isOfMake, makeScope } from './makeScope';

const fleet = (...makes) => makes.map((manufacturer) => ({ manufacturer }));

describe('makeScope', () => {
  it('never narrows a fleet of one make, whatever the address asks for', () => {
    expect(makeScope(fleet('TATA', 'Tata Motors', ''), 'VOLVO')).toEqual({
      makes: ['TATA'],
      manufacturer: '',
    });
    expect(makeScope(fleet('TATA'), 'TATA').manufacturer).toBe('');
  });

  it('keeps one of two makes, and any of three or more', () => {
    expect(makeScope(fleet('TATA', 'EICHER'), 'TATA').manufacturer).toBe('TATA');
    expect(makeScope(fleet('TATA', 'EICHER', 'VOLVO'), 'VOLVO,TATA').manufacturer).toBe(
      'TATA,VOLVO',
    );
    expect(makeScope(fleet('TATA', 'EICHER'), 'VOLVO').manufacturer).toBe('');
  });

  it('takes the address at its word until the truck list has loaded', () => {
    expect(makeScope(null, 'TATA,EICHER')).toEqual({ makes: [], manufacturer: 'EICHER,TATA' });
  });
});

describe('isOfMake', () => {
  it('matches one make, several makes and every make', () => {
    const truck = { manufacturer: 'ASHOK-LEYLAND' };
    expect(isOfMake(truck, '')).toBe(true);
    expect(isOfMake(truck, 'ASHOK LEYLAND,TATA')).toBe(true);
    expect(isOfMake(truck, 'TATA')).toBe(false);
    expect(isOfMake({}, 'UNKNOWN')).toBe(true);
  });
});

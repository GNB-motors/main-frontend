import { describe, expect, it } from 'vitest';
import { initialLoadForm, loadFormReducer, loadFormErrors, toLoadPayload } from './loadForm';

const trip = {
  registrationNumber: 'WB11F4262',
  vehicleId: 'v1',
  pickup: { name: 'Plant' },
  drop: { name: 'Depot' },
};

describe('loadForm', () => {
  it('starts from the trip’s truck and places', () => {
    const form = initialLoadForm({ trip });
    expect(form).toMatchObject({
      vehicleReg: 'WB11F4262',
      vehicleId: 'v1',
      origin: 'Plant',
      destination: 'Depot',
    });
  });

  it('needs only the truck', () => {
    const form = initialLoadForm({ trip });
    expect(loadFormErrors(form)).toEqual({});
    const body = toLoadPayload(form, { tripKey: 'k1' });
    expect(body).toMatchObject({ vehicleId: 'v1', tripKey: 'k1', loaded: { qty: null } });
    expect(body.rate).toBeUndefined();
  });

  it('drops the fleet vehicle when the plate is retyped, and needs a plate then', () => {
    let form = loadFormReducer(initialLoadForm({ trip }), {
      type: 'set',
      field: 'vehicleReg',
      value: '',
    });
    expect(form.vehicleId).toBeNull();
    expect(loadFormErrors(form).vehicleReg).toBeTruthy();
    form = loadFormReducer(form, { type: 'set', field: 'vehicleReg', value: 'WB 23 A 1' });
    expect(toLoadPayload(form)).toMatchObject({ vehicleReg: 'WB 23 A 1' });
  });

  it('refuses a quantity that is not a number', () => {
    const form = { ...initialLoadForm({ trip }), loadedQty: '12,5x' };
    expect(loadFormErrors(form).loadedQty).toBeTruthy();
  });

  it('uses the resolved rate card on CARD and the typed rate on MANUAL', () => {
    const base = { ...initialLoadForm({ trip }), loadedQty: '24.5' };
    const card = toLoadPayload(base, {
      resolved: { found: true, rate: 820, unit: 'PER_MT', rateCardId: 'rc1', billOn: 'DELIVERED' },
    });
    expect(card.rate).toEqual({
      amount: 820,
      unit: 'PER_MT',
      source: 'RATE_CARD',
      rateCardId: 'rc1',
      billOn: 'DELIVERED',
    });
    const manual = toLoadPayload({
      ...base,
      rateMode: 'MANUAL',
      rateAmount: '900',
      rateUnit: 'PER_MT',
    });
    expect(manual.rate).toMatchObject({ amount: 900, source: 'MANUAL' });
  });

  it('sends rev, not tripKey, on an edit', () => {
    const form = initialLoadForm({
      load: { _id: 'l1', rev: 3, vehicleReg: 'X1', loaded: { qty: 2, unit: 'MT' } },
    });
    const body = toLoadPayload(form, { tripKey: 'k1' });
    expect(body.rev).toBe(3);
    expect(body.tripKey).toBeUndefined();
  });
});

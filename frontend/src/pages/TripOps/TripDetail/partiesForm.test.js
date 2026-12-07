import { describe, expect, it } from 'vitest';
import {
  initialPartiesForm,
  partiesFormReducer,
  partiesFormErrors,
  toPartiesPayload,
} from './partiesForm';

describe('partiesForm', () => {
  it('keeps an existing party id and sends blanks as null', () => {
    let form = initialPartiesForm({ freightPayer: { partyId: 'p1', name: 'Ambuja' } });
    form = partiesFormReducer(form, {
      type: 'party',
      role: 'buyer',
      field: 'name',
      value: 'Depot Ltd',
    });
    const body = toPartiesPayload(form, { freightPayer: { partyId: 'p1' } });
    expect(body.freightPayer).toEqual({ partyId: 'p1', name: 'Ambuja', gstin: null });
    expect(body.buyer).toEqual({ partyId: null, name: 'Depot Ltd', gstin: null });
    expect(body.seller).toBeNull();
    expect(body.truckOwner).toBeNull();
  });

  it('checks the shape of a GSTIN that is filled in', () => {
    const form = partiesFormReducer(initialPartiesForm(), {
      type: 'party',
      role: 'seller',
      field: 'gstin',
      value: '27AAP',
    });
    expect(partiesFormErrors(form).seller).toBeTruthy();
  });
});

/**
 * Who is who on a load (plan P3c): seller, buyer, the freight payer (who pays
 * us), who asked for the truck, a broker, the truck owner and the freight
 * terms. Pure; tested in partiesForm.test.js. All optional.
 */
export const PARTY_ROLES = [
  ['seller', 'Seller / consignor'],
  ['buyer', 'Buyer / consignee'],
  ['freightPayer', 'Freight payer (pays us)'],
  ['requestedBy', 'Requested the truck'],
  ['broker', 'Broker'],
];

export const FREIGHT_TERMS = [
  ['FOR_DESTINATION', 'FOR destination (seller pays)'],
  ['EX_WORKS', 'Ex-works (buyer pays)'],
];

export const LR_TERMS = [
  ['PAID', 'Paid'],
  ['TO_PAY', 'To pay'],
  ['TO_BE_BILLED', 'To be billed'],
];

export function initialPartiesForm(parties = {}) {
  const form = {};
  for (const [role] of PARTY_ROLES) {
    form[role] = { name: parties?.[role]?.name || '', gstin: parties?.[role]?.gstin || '' };
  }
  form.truckOwnerKind = parties?.truckOwner?.kind || '';
  form.truckOwnerName = parties?.truckOwner?.name || '';
  form.freightTerms = parties?.freightTerms || '';
  form.lrTerms = parties?.lrTerms || '';
  return form;
}

export function partiesFormReducer(state, action) {
  if (action.type === 'party') {
    return { ...state, [action.role]: { ...state[action.role], [action.field]: action.value } };
  }
  if (action.type === 'set') return { ...state, [action.field]: action.value };
  return state;
}

/** A GSTIN that is filled in must look like one; the server checks the check digit. */
export function partiesFormErrors(form) {
  const errors = {};
  for (const [role] of PARTY_ROLES) {
    const gstin = form[role].gstin.trim();
    if (gstin && !/^[0-9A-Za-z]{15}$/.test(gstin))
      errors[role] = 'A GSTIN has 15 letters and digits.';
  }
  return errors;
}

export function toPartiesPayload(form, existing = {}) {
  const parties = {};
  for (const [role] of PARTY_ROLES) {
    const name = form[role].name.trim();
    const gstin = form[role].gstin.trim().toUpperCase();
    parties[role] =
      name || gstin
        ? {
            partyId: existing?.[role]?.partyId?._id || existing?.[role]?.partyId || null,
            name: name || null,
            gstin: gstin || null,
          }
        : null;
  }
  parties.truckOwner = form.truckOwnerKind
    ? { kind: form.truckOwnerKind, name: form.truckOwnerName.trim() || null }
    : null;
  parties.freightTerms = form.freightTerms || null;
  parties.lrTerms = form.lrTerms || null;
  return parties;
}

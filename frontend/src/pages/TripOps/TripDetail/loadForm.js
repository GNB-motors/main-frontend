/**
 * The add/edit load form: its state, reducer and the request body it sends.
 * Pure; tested in loadForm.test.js. A load needs only something that names the
 * truck (plan P2); every other field is optional, and quantities that are not
 * numbers are the one thing refused (impossible input).
 */
export const QTY_UNITS = ['MT', 'KG', 'KL', 'L', 'BAG', 'PKG', 'TRIP'];
export const QTY_SOURCES = ['WEIGHMENT', 'EWB', 'DO', 'LR', 'MANUAL'];
export const RATE_UNITS = ['PER_MT', 'PER_KL', 'PER_KG', 'PER_TRIP', 'PER_KM', 'FLAT'];

export function initialLoadForm({ trip, load } = {}) {
  if (load) {
    return {
      rev: load.rev ?? 0,
      vehicleReg: load.vehicleRegRaw || load.vehicleReg || '',
      vehicleId: load.vehicleId?._id || load.vehicleId || null,
      materialText: load.material?.text || '',
      materialPath: load.material?.tag?.path || null,
      origin: load.origin || '',
      destination: load.destination || '',
      loadedQty: load.loaded?.qty ?? '',
      loadedUnit: load.loaded?.unit || 'MT',
      loadedSource: load.loaded?.source || 'MANUAL',
      payerPartyId:
        load.parties?.freightPayer?.partyId?._id || load.parties?.freightPayer?.partyId || '',
      payerName: load.parties?.freightPayer?.name || '',
      rateMode:
        load.rate?.source === 'RATE_CARD' ? 'CARD' : load.rate?.amount != null ? 'MANUAL' : 'CARD',
      rateAmount: load.rate?.amount ?? '',
      rateUnit: load.rate?.unit || 'PER_MT',
      rateNote: load.rate?.note || '',
    };
  }
  return {
    rev: null,
    vehicleReg: trip?.registrationNumber || '',
    vehicleId: trip?.vehicleId?._id || trip?.vehicleId || null,
    materialText: trip?.material || '',
    materialPath: null,
    origin: trip?.pickup?.name || '',
    destination: trip?.drop?.name || '',
    loadedQty: '',
    loadedUnit: 'MT',
    loadedSource: 'MANUAL',
    payerPartyId: '',
    payerName: '',
    rateMode: 'CARD',
    rateAmount: '',
    rateUnit: 'PER_MT',
    rateNote: '',
  };
}

export function loadFormReducer(state, action) {
  switch (action.type) {
    case 'set':
      // Typing a different plate drops the fleet vehicle the form started with.
      if (action.field === 'vehicleReg')
        return { ...state, vehicleReg: action.value, vehicleId: null };
      return { ...state, [action.field]: action.value };
    case 'reset':
      return action.value;
    case 'rev':
      return { ...state, rev: action.value };
    default:
      return state;
  }
}

function numberOrNull(value) {
  if (value === '' || value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : NaN;
}

/** Problems the user must fix before saving: `{ field: message }`. */
export function loadFormErrors(form) {
  const errors = {};
  if (!form.vehicleId && !String(form.vehicleReg || '').trim()) {
    errors.vehicleReg = 'Name the truck: a fleet vehicle or a registration number.';
  }
  if (Number.isNaN(numberOrNull(form.loadedQty)))
    errors.loadedQty = 'Loaded quantity must be a number.';
  if (form.rateMode === 'MANUAL' && Number.isNaN(numberOrNull(form.rateAmount))) {
    errors.rateAmount = 'Rate must be a number.';
  }
  return errors;
}

/**
 * The POST /loads (or PATCH /loads/:id) body. `resolved` is the rate the
 * server said applies (GET /rate-cards/resolve), used when the form is on CARD.
 */
export function toLoadPayload(form, { tripKey = null, resolved = null } = {}) {
  const qty = numberOrNull(form.loadedQty);
  const body = {
    ...(form.vehicleId
      ? { vehicleId: form.vehicleId }
      : { vehicleReg: String(form.vehicleReg).trim() }),
    material: {
      text: form.materialText.trim() || null,
      ...(form.materialPath ? { tag: { path: form.materialPath } } : {}),
    },
    origin: form.origin.trim() || null,
    destination: form.destination.trim() || null,
    loaded: qty == null ? { qty: null } : { qty, unit: form.loadedUnit, source: form.loadedSource },
    parties: {
      freightPayer:
        form.payerPartyId || form.payerName.trim()
          ? { partyId: form.payerPartyId || null, name: form.payerName.trim() || null }
          : null,
    },
  };
  if (form.rateMode === 'MANUAL' && numberOrNull(form.rateAmount) != null) {
    body.rate = {
      amount: numberOrNull(form.rateAmount),
      unit: form.rateUnit,
      source: 'MANUAL',
      note: form.rateNote.trim() || null,
    };
  } else if (form.rateMode === 'CARD' && resolved?.found) {
    body.rate = {
      amount: resolved.rate,
      unit: resolved.unit,
      source: 'RATE_CARD',
      rateCardId: resolved.rateCardId,
      billOn: resolved.billOn ?? null,
    };
  }
  if (form.rev != null) body.rev = form.rev;
  else if (tripKey) body.tripKey = tripKey;
  return body;
}

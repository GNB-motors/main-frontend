/**
 * Trip Operations › Setup as pure functions (handoff doc §3.6, decisions A9,
 * A10): rate cards, document packs and the tag tree. Reads the shapes in
 * ../CONTRACT_ASSUMPTIONS.md (rows 1–3, 12–14, 30–31).
 */
import { formatINR } from '../../../utils/formatters';
import { day, isKnown, tagText, words } from '../shared/opsFormat';

export const SETUP_TABS = Object.freeze([
  { id: 'rates', label: 'Rate cards', flags: ['tripLoads'] },
  { id: 'packs', label: 'Document packs', flags: ['tripLoads'] },
  { id: 'tags', label: 'Tags', flags: ['tripLoads', 'tripCosts', 'vehicleDowntime'] },
]);

/** The tabs this org may see: a tab shows when any of its flags is on. */
export function visibleTabs(isEnabled) {
  return SETUP_TABS.filter((tab) => tab.flags.some((flag) => isEnabled(flag)));
}

// ─── Rate cards ──────────────────────────────────────────────────────────────

export const RATE_UNITS = Object.freeze([
  { id: 'PER_MT', label: 'Per tonne', short: 'per tonne' },
  { id: 'PER_KL', label: 'Per kilolitre', short: 'per kL' },
  { id: 'PER_KG', label: 'Per kg', short: 'per kg' },
  { id: 'PER_TRIP', label: 'Per trip', short: 'per trip' },
  { id: 'PER_KM', label: 'Per km', short: 'per km' },
  { id: 'FLAT', label: 'Flat amount', short: 'flat' },
]);

export const BILL_ON = Object.freeze([
  { id: 'LOADED', label: 'Loaded quantity' },
  { id: 'DELIVERED', label: 'Delivered quantity' },
  { id: 'MIN', label: 'Smaller of loaded and delivered' },
]);

const MATCHED_ON = Object.freeze({
  PARTY_MATERIAL_ROUTE: 'Freight payer, material and lane',
  PARTY_MATERIAL: 'Freight payer and material, on any lane',
  PARTY: 'Freight payer only, any material and lane',
});

export function rateText(rate, unit) {
  if (!isKnown(rate)) return '—';
  const u = RATE_UNITS.find((x) => x.id === unit);
  return `${formatINR(Number(rate), { decimals: Number(rate) % 1 ? 2 : 0 })} ${u ? u.short : words(unit)}`.trim();
}

/** A blank bill-on is the default (loaded) and is labelled as one. */
export function billOnText(billOn) {
  const option = BILL_ON.find((x) => x.id === billOn);
  return option ? option.label : 'Loaded quantity (default)';
}

export function matchedOnText(matchedOn) {
  return MATCHED_ON[matchedOn] || words(matchedOn) || '—';
}

const nameOf = (populated, fallback) =>
  (populated && typeof populated === 'object' && populated.name) || fallback;

export function rateCardRow(card) {
  return {
    id: card._id,
    payer: nameOf(card.party, nameOf(card.partyId, '—')),
    material: card.materialTag?.path ? tagText(card.materialTag) : card.material || 'Any material',
    lane: nameOf(card.route, nameOf(card.routeId, card.routeId ? 'Lane on record' : 'Any lane')),
    rate: rateText(card.rate, card.unit),
    billOn: billOnText(card.billOn),
    billOnDefault: !card.billOn,
    effective: `${day(card.effectiveFrom)} – ${card.effectiveTo ? day(card.effectiveTo) : 'now'}`,
    status: words(card.status) || 'Active',
    active: !card.status || card.status === 'ACTIVE',
  };
}

export function emptyRateForm(today) {
  return {
    partyId: '',
    material: '',
    materialPath: '',
    routeId: '',
    rate: '',
    unit: 'PER_MT',
    billOn: '',
    effectiveFrom: today,
  };
}

/** Field errors for a new rate card; an empty object means it can be sent. */
export function rateFormErrors(form) {
  const errors = {};
  if (!form.partyId) errors.partyId = 'Choose the freight payer this rate is for';
  if (!isKnown(form.rate) || Number(form.rate) <= 0)
    errors.rate = 'Enter the rate as a number above 0';
  if (!RATE_UNITS.some((u) => u.id === form.unit)) errors.unit = 'Choose a unit';
  if (!form.effectiveFrom) errors.effectiveFrom = 'Choose the date the rate starts';
  return errors;
}

/** The POST /rate-cards body; empty optional fields are left out. */
export function rateFormBody(form, materialTag = null) {
  return {
    partyId: form.partyId,
    ...(form.routeId ? { routeId: form.routeId } : {}),
    ...(form.material.trim() ? { material: form.material.trim().toUpperCase() } : {}),
    ...(materialTag ? { materialTag } : {}),
    rate: Number(form.rate),
    unit: form.unit,
    ...(form.billOn ? { billOn: form.billOn } : {}),
    effectiveFrom: new Date(`${form.effectiveFrom}T00:00:00+05:30`).toISOString(),
  };
}

// ─── Document packs ──────────────────────────────────────────────────────────

/** Two-letter state codes (as on the GSTIN and the vehicle plate). */
export const STATES = Object.freeze([
  ['AP', 'Andhra Pradesh'],
  ['BR', 'Bihar'],
  ['CG', 'Chhattisgarh'],
  ['DL', 'Delhi'],
  ['GA', 'Goa'],
  ['GJ', 'Gujarat'],
  ['HR', 'Haryana'],
  ['JH', 'Jharkhand'],
  ['KA', 'Karnataka'],
  ['KL', 'Kerala'],
  ['MP', 'Madhya Pradesh'],
  ['MH', 'Maharashtra'],
  ['OD', 'Odisha'],
  ['PB', 'Punjab'],
  ['RJ', 'Rajasthan'],
  ['TN', 'Tamil Nadu'],
  ['TS', 'Telangana'],
  ['UP', 'Uttar Pradesh'],
  ['UK', 'Uttarakhand'],
  ['WB', 'West Bengal'],
]);

const stateName = (code) => (STATES.find(([c]) => c === code) || [null, code])[1];

/** "Coal · Jharkhand · any freight payer". */
export function packScopeText(pack) {
  return [
    pack.materialPath ? tagText({ path: pack.materialPath }) : 'Any material',
    pack.state ? stateName(pack.state) : 'any state',
    pack.party?.name || (pack.partyId ? 'one freight payer' : 'any freight payer'),
  ].join(' · ');
}

export function packKey(pack) {
  return [
    pack.materialPath || '*',
    pack.state || '*',
    pack.partyId?._id || pack.partyId || '*',
  ].join('|');
}

export function packRow(pack) {
  return {
    key: pack._id || packKey(pack),
    name: pack.name || packScopeText(pack),
    scope: packScopeText(pack),
    before: (pack.beforeGateOut || []).map((path) => tagText({ path })),
    atDelivery: (pack.atDelivery || []).map((path) => tagText({ path })),
    isDefault: pack.source === 'DEFAULT',
  };
}

export function packForm(pack) {
  return {
    name: pack?.name || '',
    materialPath: pack?.materialPath || '',
    state: pack?.state || '',
    partyId: pack?.partyId?._id || pack?.partyId || '',
    beforeGateOut: [...(pack?.beforeGateOut || [])],
    atDelivery: [...(pack?.atDelivery || [])],
  };
}

/**
 * The PUT /document-packs body after one pack is saved: every pack the org owns,
 * with the edited one replaced (matched by id, else by its scope) or added.
 * Default packs are not sent; saving a default makes it the org's own.
 */
export function packsBody(packs, editing, form) {
  const own = packs.filter((p) => p.source !== 'DEFAULT');
  const next = {
    ...(editing?.source !== 'DEFAULT' && editing?._id ? { _id: editing._id } : {}),
    ...(editing?.source !== 'DEFAULT' && isKnown(editing?.rev) ? { rev: editing.rev } : {}),
    name: form.name.trim() || packScopeText(form),
    materialPath: form.materialPath || null,
    state: form.state || null,
    partyId: form.partyId || null,
    beforeGateOut: form.beforeGateOut,
    atDelivery: form.atDelivery,
  };
  const sameScope = (p) => packKey(p) === packKey(next);
  const replaced = own.map((p) =>
    (next._id && p._id === next._id) || (!next._id && sameScope(p)) ? next : p,
  );
  const included = replaced.includes(next) ? replaced : [...replaced, next];
  return {
    packs: included.map((p) => ({
      ...(p._id ? { _id: p._id } : {}),
      ...(isKnown(p.rev) ? { rev: p.rev } : {}),
      name: p.name,
      materialPath: p.materialPath || null,
      state: p.state || null,
      partyId: p.partyId?._id || p.partyId || null,
      beforeGateOut: p.beforeGateOut || [],
      atDelivery: p.atDelivery || [],
    })),
  };
}

// ─── Tags ────────────────────────────────────────────────────────────────────

export const TAG_DOMAINS = Object.freeze([
  { id: 'COST', label: 'Cost heads' },
  { id: 'COMPONENT', label: 'Components' },
  { id: 'DOWNTIME_WAIT', label: 'Wait reasons' },
  { id: 'DOWNTIME_CAUSE', label: 'Downtime causes' },
  { id: 'MATERIAL', label: 'Materials' },
  { id: 'DOC_KIND', label: 'Document kinds' },
  { id: 'GATE_REJECT', label: 'Gate rejections' },
  { id: 'VEHICLE_GROUP', label: 'Truck groups' },
]);

/** Tags go three levels deep. */
export const MAX_TAG_DEPTH = 3;

/** The flat tag list in tree order, with the counts the rows show. */
export function tagTree(tags = []) {
  const sorted = tags.slice().sort((a, b) => String(a.path).localeCompare(String(b.path)));
  return sorted.map((tag) => ({
    ...tag,
    depth: tag.depth || 1,
    children: sorted.filter((t) => t.parentId && t.parentId === tag._id).length,
    canAddChild: (tag.depth || 1) < MAX_TAG_DEPTH,
  }));
}

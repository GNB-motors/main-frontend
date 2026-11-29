/**
 * GST registrations for Settings › Locations (owner ask, 29 Nov 2026).
 *
 * A business usually has ONE GST registration for every location, so the
 * screen works per registration, not per branch: one GSTIN + portal login,
 * assigned to locations. A location registered separately is assigned to its
 * own registration instead. The backend still stores GST on each branch
 * (GET / PATCH /api/branches/:id/gst), so a registration is the branches that
 * share a GSTIN, and saving one writes the same values to each of its
 * branches. Pure; tested in gstRegistrations.test.js.
 */

const idOf = (branch) => String(branch._id);

/**
 * Group branch GST settings into registrations.
 * @param {Array} branches every location ({ _id, name, ... })
 * @param {Map<string, Object>} settingsById GET /api/branches/:id/gst per branch id
 * @returns {{ registrations: Array, unassigned: Array }}
 */
export function registrationsFrom(branches = [], settingsById = new Map()) {
  const groups = new Map();
  const unassigned = [];
  for (const branch of branches) {
    const s = settingsById.get(idOf(branch)) || {};
    const gstin = String(s.gstin || '')
      .trim()
      .toUpperCase();
    if (!gstin) {
      unassigned.push(branch);
      continue;
    }
    if (!groups.has(gstin)) {
      groups.set(gstin, {
        key: gstin,
        gstin,
        transporterId: s.transporterId || '',
        ewbUsername: s.ewbUsername || '',
        ewbPassword: s.ewbPassword || '',
        hasEwbPassword: Boolean(s.hasEwbPassword || s.ewbPassword),
        registeredOnGsp: Boolean(s.registeredOnGsp),
        branches: [],
        mixedLogin: false,
      });
    }
    const group = groups.get(gstin);
    if ((s.ewbUsername || '') !== group.ewbUsername) group.mixedLogin = true;
    if (!group.ewbPassword && s.ewbPassword) group.ewbPassword = s.ewbPassword;
    if (s.hasEwbPassword) group.hasEwbPassword = true;
    group.branches.push(branch);
  }
  return { registrations: [...groups.values()], unassigned };
}

/**
 * The locations a NEW registration starts with: every location for the first
 * one (one GSTIN for the whole business is the usual case), the locations with
 * no registration for a later one.
 */
export function defaultSelection(branches = [], registrations = [], unassigned = []) {
  return (registrations.length ? unassigned : branches).map(idOf);
}

/** "All locations", one or two names, or "3 of 5 locations". */
export function locationsSummary(selectedIds = [], branches = []) {
  const selected = branches.filter((b) => selectedIds.includes(idOf(b)));
  if (!selected.length) return 'No location';
  if (selected.length === branches.length) {
    return branches.length === 1 ? selected[0].name : `All locations (${branches.length})`;
  }
  if (selected.length <= 2) return selected.map((b) => b.name).join(', ');
  return `${selected.length} of ${branches.length} locations`;
}

/**
 * What saving changes: `add` gets the registration, `keep` gets the (possibly
 * edited) values again, `remove` loses its GSTIN and stops being pulled.
 * Branches added from another registration move here.
 */
export function assignmentPlan(registration, selectedIds = []) {
  const current = new Set((registration?.branches || []).map(idOf));
  const selected = new Set(selectedIds.map(String));
  return {
    add: [...selected].filter((id) => !current.has(id)),
    keep: [...selected].filter((id) => current.has(id)),
    remove: [...current].filter((id) => !selected.has(id)),
  };
}

/** Selected locations that sit on ANOTHER registration today: `{ branch, from }`. */
export function movedHere(selectedIds = [], registration, registrations = []) {
  const out = [];
  for (const other of registrations) {
    if (registration && other.key === registration.key) continue;
    for (const branch of other.branches) {
      if (selectedIds.includes(idOf(branch))) out.push({ branch, from: other.gstin });
    }
  }
  return out;
}

/**
 * The PATCH body that puts a branch on a registration. The password is sent
 * only when known (typed, or returned by the backend); blank keeps a branch's
 * saved one.
 */
export function registrationBody(values) {
  const body = {
    gstin: String(values.gstin || '')
      .trim()
      .toUpperCase(),
    transporterId: String(values.transporterId || '')
      .trim()
      .toUpperCase(),
    ewbUsername: String(values.ewbUsername || '').trim(),
    registeredOnGsp: Boolean(values.registeredOnGsp),
  };
  if (values.ewbPassword) body.ewbPassword = values.ewbPassword;
  return body;
}

/** The PATCH body that takes a branch off every registration. */
export const CLEAR_BODY = Object.freeze({ gstin: '', transporterId: '', registeredOnGsp: false });

/**
 * A location being added must get the portal password. When the registration
 * has one saved but the backend did not send it back, it has to be typed once.
 */
export function needsPassword(registration, plan, typedPassword) {
  if (typedPassword) return false;
  if (!plan.add.length) return false;
  return Boolean(registration?.hasEwbPassword) && !registration?.ewbPassword;
}

/** Every PATCH a save makes, as `{ id, body }`, in a stable order. */
export function savePatches(values, plan) {
  const body = registrationBody(values);
  return [
    ...[...plan.keep, ...plan.add].map((id) => ({ id, body })),
    ...plan.remove.map((id) => ({ id, body: { ...CLEAR_BODY } })),
  ];
}

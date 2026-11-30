/**
 * The truck's authorisations on a load (plan P3c): nomination, indent,
 * placement, SAP delivery, DO truck allotment, gate pass. Pure; tested in
 * authForm.test.js. One truck can hold two at once.
 */
import { dateInput } from '../shared/opsFormat';

export const AUTH_KINDS = [
  ['NOMINATION', 'Nomination'],
  ['INDENT', 'Indent'],
  ['PLACEMENT', 'Placement'],
  ['SAP_DELIVERY', 'SAP delivery no.'],
  ['DO_TRUCK_ALLOTMENT', 'DO truck allotment'],
  ['GATE_PASS', 'Gate pass'],
];

export const AUTH_STATUS = ['ACTIVE', 'USED', 'EXPIRED', 'CANCELLED'];

let seq = 0;
function rowKey() {
  seq += 1;
  return `new-${seq}`;
}

export function authRows(authorisations = []) {
  return authorisations.map((a) => ({
    key: a._id || rowKey(),
    _id: a._id || null,
    kind: a.kind || 'NOMINATION',
    number: a.number || '',
    issuedBy: a.issuedBy?.name || '',
    validFrom: a.validFrom ? dateInput(a.validFrom) : '',
    validUpto: a.validUpto ? dateInput(a.validUpto) : '',
    qtyAllotted: a.qtyAllotted ?? '',
    status: a.status || 'ACTIVE',
  }));
}

export function newAuthRow() {
  return authRows([{}])[0];
}

export function authRowErrors(rows) {
  return rows
    .filter((r) => r.qtyAllotted !== '' && !Number.isFinite(Number(r.qtyAllotted)))
    .map((r) => r.key);
}

export function toAuthPayload(rows) {
  return rows.map((r) => ({
    ...(r._id ? { _id: r._id } : {}),
    kind: r.kind,
    number: r.number.trim() || null,
    issuedBy: r.issuedBy.trim() ? { name: r.issuedBy.trim() } : null,
    validFrom: r.validFrom || null,
    validUpto: r.validUpto || null,
    qtyAllotted: r.qtyAllotted === '' ? null : Number(r.qtyAllotted),
    status: r.status,
  }));
}

export function authKindText(kind) {
  return (AUTH_KINDS.find(([k]) => k === kind) || [null, kind])[1];
}

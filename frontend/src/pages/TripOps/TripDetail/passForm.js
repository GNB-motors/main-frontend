/**
 * The transit pass form (eTP, Bihar ISTP, mining challan, DAE permit, AERB
 * consent). Pure; tested in passForm.test.js. Every field is optional except
 * the kind; numbers that are not numbers are refused.
 */
import { dateTimeInput, fromDateTimeInput } from '../shared/opsFormat';

export const PASS_KINDS = [
  ['ETP', 'State e-transit pass'],
  ['ISTP', 'Bihar inter-state pass'],
  ['MINING_CHALLAN', 'Mining challan'],
  ['DAE_PERMIT', 'DAE permit'],
  ['AERB_CONSENT', 'AERB consent'],
];

export const PASS_STATES = [
  ['OD', 'Odisha'],
  ['JH', 'Jharkhand'],
  ['CG', 'Chhattisgarh'],
  ['MP', 'Madhya Pradesh'],
  ['BR', 'Bihar'],
  ['WB', 'West Bengal'],
  ['RJ', 'Rajasthan'],
  ['UP', 'Uttar Pradesh'],
  ['MH', 'Maharashtra'],
  ['GJ', 'Gujarat'],
  ['HR', 'Haryana'],
  ['KA', 'Karnataka'],
  ['TS', 'Telangana'],
  ['AP', 'Andhra Pradesh'],
  ['TN', 'Tamil Nadu'],
  ['GA', 'Goa'],
];

export function passKindText(kind) {
  return (PASS_KINDS.find(([k]) => k === kind) || [null, kind || 'Pass'])[1];
}

export function initialPassForm({ pass = null, tripReg = '' } = {}) {
  return {
    kind: pass?.kind || 'ETP',
    state: pass?.state || '',
    passNumber: pass?.passNumber || '',
    holder: pass?.holder || '',
    mineralText: pass?.mineralText || '',
    grade: pass?.grade || '',
    net: pass?.qty?.net ?? '',
    unit: pass?.qty?.unit || 'MT',
    vehicleReg: pass?.vehicleReg || tripReg || '',
    origin: pass?.origin || '',
    destination: pass?.destination || '',
    issuedAt: pass?.issuedAt ? dateTimeInput(pass.issuedAt) : '',
    validUpto: pass?.validUpto ? dateTimeInput(pass.validUpto) : '',
    royaltyRef: pass?.royaltyRef || '',
  };
}

export function passFormErrors(form) {
  const errors = {};
  if (form.net !== '' && !Number.isFinite(Number(form.net)))
    errors.net = 'Net quantity must be a number.';
  return errors;
}

export function toPassPayload(form) {
  const text = (v) => (String(v || '').trim() ? String(v).trim() : null);
  return {
    kind: form.kind,
    state: text(form.state),
    passNumber: text(form.passNumber),
    holder: text(form.holder),
    mineralText: text(form.mineralText),
    grade: text(form.grade),
    qty: { net: form.net === '' ? null : Number(form.net), unit: form.unit },
    vehicleReg: text(form.vehicleReg),
    origin: text(form.origin),
    destination: text(form.destination),
    issuedAt: fromDateTimeInput(form.issuedAt),
    validUpto: fromDateTimeInput(form.validUpto),
    royaltyRef: text(form.royaltyRef),
  };
}

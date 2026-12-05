/**
 * The add/edit cost form (POST /trips/:tripKey/costs, PATCH …/costs/:costId).
 * Pure; tested in costForm.test.js. A negative amount is a refund and is only
 * sent after the user ticks "This is a refund" (plan P9.3: confirm, never refuse).
 */
import { dateInput } from '../shared/opsFormat';

export const PAYMENT_MODES = ['CASH', 'UPI', 'FASTAG', 'FUEL_CARD', 'DRIVER_ADVANCE', 'CREDIT'];
export const PAID_BY = ['DRIVER', 'OFFICE', 'OWNER', 'OTHER'];

export function initialCostForm(cost = null) {
  if (!cost) {
    return {
      rev: null,
      tagPath: null,
      amount: '',
      expenseDate: dateInput(),
      title: '',
      paymentMode: '',
      paidByKind: '',
      paidByName: '',
      note: '',
      isRefund: false,
    };
  }
  return {
    rev: cost.rev ?? 0,
    tagPath: cost.tags?.[0]?.path || null,
    amount: cost.amount ?? '',
    expenseDate: cost.expenseDate ? dateInput(cost.expenseDate) : dateInput(),
    title: cost.title || '',
    paymentMode: cost.paymentMode || '',
    paidByKind: cost.paidBy?.kind || '',
    paidByName: cost.paidBy?.name || '',
    note: cost.note || cost.description || '',
    isRefund: Boolean(cost.isRefund),
  };
}

export function costFormErrors(form) {
  const errors = {};
  if (!form.tagPath) errors.tagPath = 'Choose what the money was for.';
  const n = Number(form.amount);
  if (form.amount === '' || !Number.isFinite(n)) errors.amount = 'Amount must be a number.';
  else if (n < 0 && !form.isRefund)
    errors.amount = 'A negative amount is a refund: tick "This is a refund" to save it.';
  else if (n > 0 && form.isRefund) errors.amount = 'Enter a refund as a negative amount.';
  return errors;
}

/** `tag` is the TagRef for form.tagPath (tagRefFor in shared/tagOptions). */
export function toCostPayload(form, tag) {
  const body = {
    tag,
    amount: Number(form.amount),
    expenseDate: form.expenseDate,
    title: form.title.trim() || null,
    paymentMode: form.paymentMode || null,
    paidBy: form.paidByKind
      ? { kind: form.paidByKind, name: form.paidByName.trim() || null }
      : null,
    note: form.note.trim() || null,
  };
  if (form.isRefund) {
    body.isRefund = true;
    body.confirmRefund = true;
  }
  if (form.rev != null) body.rev = form.rev;
  return body;
}

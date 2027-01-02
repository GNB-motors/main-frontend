import { istDayString } from '@/utils/dateUtils';

const day = (value) => (value ? istDayString(value) : '') || '';

/** What the server knows about a licence, as the values of the three form fields. */
export const toLicenceForm = (licence) => ({
  licenseNumber: licence?.licenseNumber || '',
  dateOfBirth: day(licence?.dateOfBirth),
  licenseExpiryDate: day(licence?.expiryDate),
});

/** Only the fields a person changed, so an untouched one is never written again. */
export const licenceChanges = (before, after) =>
  Object.fromEntries(
    Object.keys(toLicenceForm()).flatMap((field) => {
      const value = String(after[field] ?? '').trim();
      return value === before[field] ? [] : [[field, value]];
    }),
  );

/** What a person should look at on a receipt. Every flag is one the server measured. Pure. */
import { checkFacts, hasUsablePhotoUrl } from './receiptVerification';
import { fillTimeFromDraft } from './predictedTime';
import { mileageLine } from './chatDraft';

/** Each check: what it looked at, and the short flag when it failed. */
const CHECKS = {
  LITRES_MATCH: ['Litres in the message and on the pump', 'Litres differ'],
  ACCOUNTED_MATCH: ['Litres given and accounted', 'Accounted litres differ'],
  READINGS_CONFLICT: ['Pump photos of one fill', 'Pump photos differ'],
  PHOTO_COPY: ['Dashboard photo used once', 'Dashboard photo reused'],
  ODOMETER_ORDER: ['Odometer after the last fill', 'Odometer went back'],
  KM_MATCH: ['Km in the message and on the odometer', 'Km differ'],
  MILEAGE_MATH: ['Mileage in the message', 'Mileage is off'],
  PUMP_MATH: ['Litres × rate = amount', 'Amount is off'],
  TIME_PRESENT: ['Time on the photo', 'No time on the photo'],
  TRUCK_ONE: ['One certain truck', 'Truck not certain'],
  FUEL_TYPE: ['Diesel, not another fuel', 'May not be diesel'],
  NOT_DUPLICATE: ['Not recorded before', 'May be recorded twice'],
  POSSIBLE_REPEAT: ['Not a repeat of another fill', 'May be a repeat'],
  TELEMATICS_RISE: ['Tank level rose', 'No tank rise seen'],
  FULL_TANK_SEEN: ['Tank filled to the top', 'Full tank not seen'],
};

/** The plain name of a check. A check we have no words for keeps its own name. */
export const checkName = (name) => (Object.hasOwn(CHECKS, name) ? CHECKS[name][0] : name);

/**
 * The flags of a receipt: `{ key, short, detail }`, the most serious first.
 * A missing time is said in the time column, so it is not repeated here.
 */
export const flagsOf = (row) => {
  const flags = [];
  const refill = row?.refillCheck;
  if (refill?.unusual === true) {
    const reasons = Array.isArray(refill.reasons) ? refill.reasons.filter(Boolean) : [];
    flags.push({ key: 'UNUSUAL', short: 'Unusual fill', detail: reasons.join(' ') });
  }
  for (const check of checkFacts(row).rows) {
    if (!check.bad || check.name === 'TIME_PRESENT') continue;
    flags.push({
      key: check.name,
      short: Object.hasOwn(CHECKS, check.name) ? CHECKS[check.name][1] : check.name,
      detail: check.detail,
    });
  }
  const mileage = mileageLine(row);
  if (mileage?.kind === 'warn') {
    flags.push({ key: 'MILEAGE_USUAL', short: 'Unusual mileage', detail: `${mileage.text}.` });
  }
  return flags;
};

/**
 * How many of the details of a bill are there. This is a count of what was read,
 * not a measure of how sure the reading is.
 */
export const detailsRead = (row) => {
  const positive = (value) => value != null && Number(value) > 0;
  const details = [
    ['photo', hasUsablePhotoUrl(row)],
    ['truck', Boolean(row?.vehicleId || row?.vehicleReg)],
    ['litres', positive(row?.litres)],
    ['rate', positive(row?.rate)],
    ['amount', positive(row?.amount)],
    ['odometer', positive(row?.odometerReading)],
    ['fill time', !fillTimeFromDraft(row).missing],
  ];
  const missing = details.filter(([, found]) => !found).map(([label]) => label);
  return { found: details.length - missing.length, of: details.length, missing };
};

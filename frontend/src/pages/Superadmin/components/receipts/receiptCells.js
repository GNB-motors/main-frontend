/**
 * What each cell of the receipts list says: a short text for the row, and the
 * rest for its tooltip. Every source we know is named; nothing is guessed. Pure.
 */
import { driverAssignedOf, driverOf, isChatRow, mileageLine, pumpOf, truckChip } from './chatDraft';
import { uploadedByLine } from './sender';
import {
  fillTimeFromDraft,
  fillTimeText,
  predictedTimeText,
  severalRisesText,
} from './predictedTime';
import { getOdometerMeta } from './receiptVerification';
import { isPhotoSource, sourceText, sourceWord } from './sourceWords';

/** The truck tags a person has to notice in the row itself. A certain truck needs none. */
const TRUCK_TAGS = {
  market: { text: 'Market', tone: 'market', detail: 'A market truck, not a fleet vehicle.' },
  likely: { text: 'Likely', tone: 'warn', detail: 'The truck is only likely.' },
  guess: {
    text: 'Guess',
    tone: 'warn',
    detail: 'Several trucks fit this fill, so this one is a guess.',
  },
  none: { text: 'Not identified', tone: 'warn', detail: 'Truck not identified.' },
};

export const truckCell = (row) => {
  const plate = row?.vehicleId?.registrationNumber || row?.vehicleReg || '—';
  const kind = row?.truck || row?.market === true ? truckChip(row).kind : null;
  const tag = TRUCK_TAGS[kind] || null;
  const mileage = mileageLine(row);
  return {
    text: plate,
    tag: tag && { text: tag.text, tone: tag.tone },
    details: [
      tag?.detail,
      kind === 'sure' ? 'The truck is certain.' : null,
      row?.plateText ? `Plate read on the photo: ${row.plateText}.` : null,
      isChatRow(row) ? 'Came in through a WhatsApp chat.' : null,
      mileage ? `Mileage: ${mileage.text}.` : null,
    ].filter(Boolean),
  };
};

/** The fill time: what the photo or the printed bill says, else our own suggestion. */
export const timeCell = (row) => {
  const fill = fillTimeFromDraft(row);
  if (fill.value) {
    return { text: fill.value, missing: false, details: fill.source ? [fill.source] : [] };
  }
  const predicted = predictedTimeText(row?.time?.predicted);
  const [, at] = /^Predicted (.+?) \(/.exec(predicted) || [];
  if (at) return { text: `~ ${at}`, missing: true, details: [`${predicted}.`] };
  const several = severalRisesText(row?.time?.predicted);
  if (several) return { text: 'Choose one', missing: true, details: [several] };
  return { text: 'Not read', missing: true, details: [fillTimeText(row?.time)] };
};

/** The pump the server matched, else the station name read off the bill. */
export const stationCell = (row) => {
  const pump = pumpOf(row);
  const text = pump?.name || row?.stationName || row?.fuelOcr?.data?.location || null;
  if (!text) return { text: '—', missing: true, details: [] };
  const source = pump?.name ? pump.source : row.stationName ? 'PHOTO' : null;
  return { text, missing: false, details: [text, ...(source ? [sourceText(source)] : [])] };
};

/**
 * Who drove, and who sent the photo: often two people. An assignment is not
 * proof that the person drove, so the tooltip says which one it is.
 */
export const driverCell = (row) => {
  const assigned = driverAssignedOf(row);
  const driver = assigned?.name || driverOf(row);
  return {
    text: driver || '—',
    missing: !driver,
    details: [
      assigned ? 'Assigned to the truck. The bill does not say who drove.' : null,
      driver ? null : 'Driver not known.',
      `${uploadedByLine(row)}.`,
    ].filter(Boolean),
  };
};

/** The odometer. A reading never wears a photo source it did not earn. */
export const odometerCell = (row) => {
  const odo = getOdometerMeta(row);
  if (odo.isMissing) {
    return {
      text: odo.isTelematicsMiss ? odo.displayReading : 'Missing',
      missing: true,
      details: [odo.detailHint],
    };
  }
  const known = sourceWord(row?.odometerSource);
  const wrongPhoto = odo.badgeText === 'Dash Photo OCR' && !isPhotoSource(row?.odometerSource);
  const source =
    known && (odo.badgeText === 'Source not recorded' || wrongPhoto)
      ? sourceText(row.odometerSource)
      : odo.badgeText;
  return { text: odo.displayReading, missing: false, details: [source] };
};

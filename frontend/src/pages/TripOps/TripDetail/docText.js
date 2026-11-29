/** Words for a paper's phase and OCR state. Pure; tested in docText.test.js. */
const PHASE = {
  BEFORE: 'Before the trip',
  DURING: 'During the trip',
  AFTER: 'After the trip',
};

export function phaseText(phase) {
  return PHASE[phase] || null;
}

const OCR = {
  NONE: 'Not read',
  PENDING: 'Being read',
  DONE: 'Read, to confirm',
  FAILED: 'Could not be read',
  CONFIRMED: 'Confirmed by a person',
};

export function ocrText(ocr) {
  const base = OCR[ocr?.status] || 'Not read';
  if (ocr?.status === 'DONE' && ocr.confidence != null) {
    return `${base} · ${Math.round(Number(ocr.confidence) * 100)}% sure`;
  }
  return base;
}

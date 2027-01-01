import { formatLitres } from '../../../utils/formatters';
import { numeric } from './overview/referenceOverviewModel';

export const litresText = (value) =>
  numeric(value) == null ? 'No reading' : formatLitres(Number(value));

export const validDate = (value) => value && Number.isFinite(new Date(value).getTime());

/** Whole days since the reading; null without a time. */
export const readingAge = (value) =>
  validDate(value)
    ? Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000))
    : null;

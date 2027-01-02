/**
 * Shared pieces of the Driver and Vehicle reports — both come from the same
 * backend rules: litres/₹ are every bill in range, distance/km/L/₹ per km
 * only from completed cycles inside the plausible km/L band.
 *
 * Pure: unit tests live next to it.
 */

import { enT } from '../copy';

export const FLEET_REPORT_PAGE_SIZE = 10;

/** "2 cycles · 1 excluded" — what a km/L figure is based on. */
export function cycleNote(cycleCount = 0, excludedCycleCount = 0, t = enT) {
  const used = t(cycleCount === 1 ? 'cycleOne' : 'cycleMany', { n: cycleCount });
  if (!cycleCount && !excludedCycleCount) return t('cycleNone');
  if (!excludedCycleCount) return used;
  return t('cycleExcluded', { used, n: excludedCycleCount });
}

/** Tooltip explaining why distance and mileage are missing when no cycle is completed. */
export function noCycleHint(t = enT) {
  return t('noCycleHint');
}

/** Tooltip explaining why cycles were left out of the ratios. */
export function excludedCycleHint(plausible, t = enT) {
  return plausible
    ? t('excludedHintBand', { min: plausible.min, max: plausible.max })
    : t('excludedHint');
}

/** Filter labels written into the exported sheet's preamble. A sheet is English. */
export function exportFilterMeta({ from, to, entityLabel, manufacturer }) {
  return [
    manufacturer
      ? { label: 'Manufacturer', value: manufacturer === 'UNKNOWN' ? 'Unclassified' : manufacturer }
      : null,
    from || to ? { label: 'Period', value: `${from || '…'} → ${to || '…'}` } : null,
    entityLabel ? { label: 'Filter', value: entityLabel } : null,
  ].filter(Boolean);
}

export const DRIVER_EXPORT_COLUMNS = [
  { key: 'driverName', label: 'Driver' },
  { key: 'mobileNumber', label: 'Mobile' },
  { key: 'totalRefuels', label: 'Bills', type: 'number' },
  { key: 'totalDieselLiters', label: 'Diesel (L)', type: 'number' },
  { key: 'totalAdBlueLiters', label: 'AdBlue (L)', type: 'number' },
  { key: 'totalFuelCost', label: 'Fuel spend (₹)', type: 'currency' },
  { key: 'totalDistanceKm', label: 'Distance in cycles (km)', type: 'number' },
  { key: 'cycleCount', label: 'Cycles used', type: 'number' },
  { key: 'excludedCycleCount', label: 'Cycles excluded', type: 'number' },
  { key: 'avgMileageKmPerL', label: 'km/L', type: 'number' },
  { key: 'costPerKm', label: '₹/km', type: 'currency' },
  { key: 'lastRefuelAt', label: 'Last bill', type: 'date' },
];

export const VEHICLE_EXPORT_COLUMNS = [
  { key: 'registrationNumber', label: 'Vehicle' },
  { key: 'vehicleType', label: 'Type' },
  { key: 'model', label: 'Model' },
  { key: 'totalRefuels', label: 'Bills', type: 'number' },
  { key: 'totalDieselLiters', label: 'Diesel (L)', type: 'number' },
  { key: 'totalDieselCost', label: 'Diesel (₹)', type: 'currency' },
  { key: 'totalAdBlueLiters', label: 'AdBlue (L)', type: 'number' },
  { key: 'totalAdBlueCost', label: 'AdBlue (₹)', type: 'currency' },
  { key: 'totalFuelCost', label: 'Fuel spend (₹)', type: 'currency' },
  { key: 'totalDistanceKm', label: 'Distance in cycles (km)', type: 'number' },
  { key: 'cycleCount', label: 'Cycles used', type: 'number' },
  { key: 'excludedCycleCount', label: 'Cycles excluded', type: 'number' },
  { key: 'averageEfficiencyKmpl', label: 'km/L', type: 'number' },
  { key: 'costPerKm', label: '₹/km', type: 'currency' },
  { key: 'lastRefuelAt', label: 'Last bill', type: 'date' },
];

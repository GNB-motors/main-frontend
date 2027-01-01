import { sendsEngineData } from '../../utils/vehicleSignals';

/**
 * The line under a truck's diesel figure. The API leaves out of diesel and
 * km/L any day the truck drove without a full engine report, and marks today
 * pending while its hourly report is still behind; this says so. A box that
 * never sends engine data has nothing pending and nothing missing.
 */
export default function telematicsFuelNote(row) {
  if (!row || !row.hasData) return null;
  if (row.fuelL == null && sendsEngineData(row.signals) === false) return 'not sent by this box';
  const missing = Number(row.fuelMissingDays) || 0;
  if (row.fuelL == null) return row.fuelPending ? 'fuel not in yet' : 'no fuel report';
  if (row.fuelPending) return "today's fuel not in yet";
  if (missing > 0)
    return `${missing} ${missing === 1 ? 'day' : 'days'} without ${row.fuelPartialDays > 0 ? 'a full report' : 'fuel'}`;
  return null;
}

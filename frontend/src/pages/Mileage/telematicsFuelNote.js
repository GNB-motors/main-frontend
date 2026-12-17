/**
 * The line under a truck's diesel figure. The API leaves out of diesel and
 * km/L any day the truck drove without fuel in the engine report, and marks
 * today pending while its hourly report is still behind; this says so.
 */
export default function telematicsFuelNote(row) {
  if (!row || !row.hasData) return null;
  const missing = Number(row.fuelMissingDays) || 0;
  if (row.fuelL == null) return row.fuelPending ? 'fuel not in yet' : 'no fuel reading';
  if (row.fuelPending) return "today's fuel not in yet";
  if (missing > 0) return `${missing} ${missing === 1 ? 'day' : 'days'} without fuel`;
  return null;
}

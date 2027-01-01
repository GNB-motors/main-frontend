/** The columns of the spots table, in order; SpotCell draws them. */
const COLUMN_LABELS = {
  location: 'Location',
  trucks: 'Vehicles',
  hours: 'Excess idle time',
  keyOn: 'Key on',
  durationShare: 'Excess · short',
  events: 'Occurrences',
  excessRupees: 'Excess waste',
};

const RIGHT = new Set(['hours', 'keyOn', 'events', 'excessRupees']);

export const SPOT_COLUMNS = Object.entries(COLUMN_LABELS).map(([key, label]) => ({
  key,
  sortKey: key,
  label,
  sortable: true,
  ...(RIGHT.has(key) ? { align: 'right' } : {}),
}));

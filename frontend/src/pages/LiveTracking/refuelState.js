const STATES = {
  OK: { label: 'Normal', tone: 'normal' },
  REFUEL_SOON: { label: 'Refuel soon', tone: 'needed' },
  CRITICAL: { label: 'Refuel now', tone: 'needed' },
};

export function refuelState(advisory, { loading = false, error = null } = {}) {
  if (error) return { label: 'Unavailable', tone: 'unknown' };
  if (!advisory && loading) return { label: 'Checking…', tone: 'unknown' };
  return STATES[advisory?.status] || { label: 'No data', tone: 'unknown' };
}

/**
 * Rows of the superadmin App usage list (GET /api/usage/admin/orgs). Pure;
 * tested in orgUsageRows.test.js. Unknown stays unknown: an organization with
 * no profile yet reads "Collecting history", never 0 opens.
 */
const fmt = new Intl.NumberFormat('en-IN');

export function historyText(state) {
  return state === 'LEARNED' ? 'Enough to compare' : 'Collecting history';
}

export function windowText(window) {
  if (!window?.from || !window?.to) return '—';
  return `${window.from} – ${window.to}`;
}

export function countText(value, state) {
  if (state !== 'LEARNED' && !value) return '—';
  return value == null ? '—' : fmt.format(value);
}

/** Search by organization name. */
export function filterOrgs(orgs = [], query = '') {
  const q = query.trim().toLowerCase();
  if (!q) return orgs;
  return orgs.filter((o) =>
    String(o.name || '')
      .toLowerCase()
      .includes(q),
  );
}

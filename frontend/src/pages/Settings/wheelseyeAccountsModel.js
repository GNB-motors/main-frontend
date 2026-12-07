/**
 * Pure view-model for WheelsEye accounts (settings page + Fleet connections).
 *
 * Source: GET api/extension/wheelseye/accounts — every WheelsEye account of the
 * org, whoever linked it:
 *   { accountId, externalAccountId, friendlyName, accountStatus,
 *     connection: 'CONNECTED'|'NEEDS_REAUTH'|'DISCONNECTED',
 *     linkedBy: [{ name, linkedAt }], vehicleCount, lastDataAt, linkedAt }
 */

/** Unwrap the API envelope ({ status, data: [...] }); anything else → []. */
export function wheelseyeRows(responseBody) {
  const rows = responseBody?.data ?? responseBody;
  return Array.isArray(rows) ? rows : [];
}

/** The name a person would use for a WheelsEye account. */
export function wheelseyeAccountTitle(row) {
  const name = String(row?.friendlyName || '').trim();
  if (name) return name;
  return row?.externalAccountId
    ? `WheelsEye account ${row.externalAccountId}`
    : 'WheelsEye account';
}

/** One badge per account. The admin state wins over the link state. */
export function wheelseyeBadge(row) {
  if (row?.accountStatus === 'DISABLED') return { label: 'Disabled by admin', tone: 'grey' };
  if (row?.accountStatus === 'AUTH_FAILED' || row?.connection === 'NEEDS_REAUTH')
    return { label: 'Reconnect needed', tone: 'crit' };
  if (row?.connection === 'CONNECTED') return { label: 'Connected', tone: 'ok' };
  return { label: 'Not connected', tone: 'warn' };
}

/** "Linked by Ravi Kumar" / "Linked by Ravi Kumar and 1 other" / null. */
export function linkedByText(row) {
  const names = (row?.linkedBy || []).map((l) => l?.name).filter(Boolean);
  if (!names.length) return null;
  if (names.length === 1) return `Linked by ${names[0]}`;
  const others = names.length - 1;
  return `Linked by ${names[0]} and ${others} other${others === 1 ? '' : 's'}`;
}

/** What the user should do, in one sentence. */
export function wheelseyeActionNote(row) {
  const badge = wheelseyeBadge(row);
  if (badge.tone === 'ok')
    return 'Data comes in by itself. WheelsEye has no auto-renew: if it stops, sign in to WheelsEye again with the GNB Edge extension on.';
  if (badge.tone === 'grey') return 'An admin turned this account off.';
  return 'Open WheelsEye in Chrome with the GNB Edge extension on and sign in again (a fresh login, not an already signed-in tab). It reconnects by itself.';
}

const VIEW_ROLES = ['OWNER', 'MANAGER', 'SUPER_ADMIN'];
/** Same roles the backend's /extension routes allow. */
export function canViewWheelseyeAccounts(role) {
  return VIEW_ROLES.includes(String(role || '').toUpperCase());
}

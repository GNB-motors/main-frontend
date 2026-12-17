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

/**
 * WheelsEye sends every truck's point about once a minute, so a whole account
 * silent for an hour is a broken link, not parked trucks: WheelsEye keeps one
 * web session per account, and a sign-in anywhere else signs GNB out without
 * the link ever being marked failed.
 */
export const WHEELSEYE_SILENT_MINUTES = 60;

/** Minutes since the account's last data; null when it never sent any. */
export function wheelseyeSilentMinutes(row, now = Date.now()) {
  const at = row?.lastDataAt ? new Date(row.lastDataAt).getTime() : NaN;
  if (!Number.isFinite(at)) return null;
  return Math.max(0, Math.round((now - at) / 60000));
}

/** "45 min" / "10 h" / "3 days". */
export function silenceText(minutes) {
  if (minutes < 120) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.round(hours / 24)} days`;
}

/**
 * One badge per account. The admin state wins over the link state, and a
 * "connected" link that has gone silent is NOT shown as connected.
 */
export function wheelseyeBadge(row, now = Date.now()) {
  if (row?.accountStatus === 'DISABLED') return { label: 'Disabled by admin', tone: 'grey' };
  if (row?.accountStatus === 'AUTH_FAILED' || row?.connection === 'NEEDS_REAUTH')
    return { label: 'Reconnect needed', tone: 'crit' };
  if (row?.connection === 'CONNECTED') {
    const silent = wheelseyeSilentMinutes(row, now);
    if (silent !== null && silent >= WHEELSEYE_SILENT_MINUTES)
      return { label: `No data for ${silenceText(silent)}`, tone: 'crit', silent: true };
    return { label: 'Connected', tone: 'ok' };
  }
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
export function wheelseyeActionNote(row, now = Date.now()) {
  const badge = wheelseyeBadge(row, now);
  if (badge.silent)
    return `WheelsEye stopped sending ${silenceText(wheelseyeSilentMinutes(row, now))} ago. This usually means someone signed in to WheelsEye with this account somewhere else, which signs GNB out. Open WheelsEye in Chrome with the GNB Edge extension on and sign in again.`;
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

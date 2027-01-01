/**
 * GPS account link health, as the header icon, the vehicles table, Vehicle 360,
 * Settings and the relink panel read it; every role in the dashboard sees it.
 * `accounts` are the FleetEdge links, `otherAccounts` the iALERT and WheelsEye
 * ones (missing from an older backend).
 * Pure: every surface derives its copy from the one
 * `/api/fleetedge/accounts/link-health` payload through these functions, so
 * the icon and the table can never disagree about an account.
 */

/** States the customer has to act on, worst first. */
export const ACTION_STATES = ['NEEDS_RELINK', 'EXPIRING'];

const regKey = (reg) =>
  String(reg || '')
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase();

const PROVIDER_NAME = { FLEETEDGE: 'FleetEdge', IALERT: 'iALERT', WHEELSEYE: 'WheelsEye' };

/** The provider's name; the rows of `accounts` carry none and are FleetEdge. */
export const providerName = (account) =>
  PROVIDER_NAME[account?.provider] || PROVIDER_NAME.FLEETEDGE;

const allAccounts = (data) => [...(data?.accounts || []), ...(data?.otherAccounts || [])];

/**
 * accountId → account and plate → account lookups. Plates are compared
 * separator-insensitively ("MH 12 AB 1234" is "MH12AB1234"). `byReg` is the
 * FleetEdge account of a plate; `linksByReg` every account that carries it,
 * because a truck can have two GPS boxes.
 */
export function indexLinkHealth(data) {
  const byAccount = new Map();
  const byReg = new Map();
  const linksByReg = new Map();
  for (const account of allAccounts(data)) {
    byAccount.set(String(account.accountId), account);
    for (const v of account.vehicles || []) {
      const key = regKey(v.registrationNumber);
      if (!key) continue;
      if (!account.provider) byReg.set(key, account);
      if (!linksByReg.has(key)) linksByReg.set(key, []);
      linksByReg.get(key).push({ account, lastDataAt: v.lastDataAt ?? null });
    }
  }
  return { byAccount, byReg, linksByReg };
}

/** Every account that carries a plate: `[{ account, lastDataAt }]`. */
export const linksForReg = (index, reg) => index?.linksByReg?.get(regKey(reg)) || [];

// The live row and the account list are written by two jobs, so the same
// reading can differ by a few minutes between them.
const SAME_READING_MS = 10 * 60 * 1000;
const timeOf = (at) => (at ? new Date(at).getTime() : NaN);

/**
 * The dead login that explains why a truck is silent, or null.
 *
 * A truck with two GPS boxes keeps sending through the other one. Then the dead
 * login is a matter for the header icon, not a reason on this truck: nothing is
 * returned when the truck sent anything after the dead login stopped.
 */
export function pausedLinkFor(index, reg, lastSignalAt = null) {
  const links = linksForReg(index, reg);
  const dead = links.find((l) => l.account.state === 'NEEDS_RELINK');
  if (!dead) return null;
  const pausedAt = dead.lastDataAt ?? dead.account.dataPausedSince ?? null;
  if (links.some((l) => l.account.state !== 'NEEDS_RELINK')) {
    const newest = Math.max(
      ...[lastSignalAt, ...links.filter((l) => l !== dead).map((l) => l.lastDataAt)]
        .map(timeOf)
        .filter(Number.isFinite),
    );
    if (newest > timeOf(pausedAt) + SAME_READING_MS) return null;
  }
  return {
    accountId: String(dead.account.accountId),
    state: dead.account.state,
    vendor: dead.account.provider || 'FLEETEDGE',
    lastDataAt: pausedAt ?? lastSignalAt,
  };
}

export const linkForAccount = (index, accountId) =>
  accountId ? index?.byAccount.get(String(accountId)) || null : null;

export const linkForReg = (index, reg) => index?.byReg.get(regKey(reg)) || null;

export const needsAction = (account) => ACTION_STATES.includes(account?.state);

/**
 * link-health accounts as the Alert inbox banner reads them. The truck count is
 * null when the payload does not say, never 0.
 */
export function linkStateItems(data) {
  return allAccounts(data).map((a) => ({
    accountId: String(a.accountId),
    vendor: a.provider || 'FLEETEDGE',
    accountName: a.friendlyName || a.fleetId || `${providerName(a)} account`,
    state: a.state,
    lastDataAt: a.lastDataAt ?? a.dataPausedSince ?? null,
    trucks:
      a.vehicleCount ?? (Array.isArray(a.vehicles) && a.vehicles.length ? a.vehicles.length : null),
    action: { label: 'Reconnect', to: '/settings/fleetedge-accounts' },
  }));
}

/** Vehicles across the fleet whose FleetEdge account needs re-linking (now or soon). */
export const vehiclesNeedingAction = (data) =>
  (data?.accounts || [])
    .filter(needsAction)
    .reduce((n, a) => n + (a.vehicleCount ?? (a.vehicles || []).length), 0);

const days = (n) => {
  const whole = Math.max(0, Math.floor(n ?? 0));
  if (whole === 0) return 'today';
  if (whole === 1) return 'in 1 day';
  return `in ${whole} days`;
};

/**
 * Short status text and tone for one account.
 * tone: 'crit' | 'warn' | 'info' | 'ok'
 */
export function linkStatus(account) {
  switch (account?.state) {
    case 'NEEDS_RELINK':
      return {
        tone: 'crit',
        label: account.reason === 'NOT_LINKED' ? 'Not connected' : 'Disconnected',
      };
    case 'EXPIRING':
      return {
        tone: account.urgent ? 'crit' : 'warn',
        label: `Expires ${days(account.daysLeft)}`,
      };
    case 'RECOVERING':
      return { tone: 'info', label: 'Reconnecting automatically' };
    case 'HEALTHY':
      return { tone: 'ok', label: 'Connected' };
    default:
      return { tone: 'info', label: '—' };
  }
}

/** One plain sentence on why the account needs the customer. */
export function linkReason(account) {
  if (account?.state === 'NEEDS_RELINK') {
    if (account.reason === 'NOT_LINKED') {
      return 'Nobody is connected to this FleetEdge account any more, so no data is coming in.';
    }
    if (account.reason === 'EXPIRED') return 'The FleetEdge sign-in ended, so data stopped.';
    return 'FleetEdge stopped accepting the saved sign-in, so data stopped.';
  }
  if (account?.state === 'EXPIRING') {
    return account.reason === 'CANNOT_RENEW'
      ? 'It was connected without auto-renew and will stop on its own.'
      : 'Its FleetEdge sign-in lasts 90 days and cannot be renewed automatically.';
  }
  return null;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** "WheelsEye: 1 account needs…" for one provider, "2 GPS accounts need…" for several. */
function accountsNeedReconnecting(accounts) {
  const n = accounts.length;
  const names = new Set(accounts.map(providerName));
  if (names.size > 1) return `${n} GPS accounts need reconnecting`;
  return `${[...names][0]}: ${plural(n, 'account needs', 'accounts need')} reconnecting`;
}

/**
 * Header icon model. The icon is always shown, so everyone has one place to
 * check the GPS accounts, of every provider:
 *   crit — accounts disconnected (red, count = how many)
 *   warn — accounts expiring soon (amber dot)
 *   ok   — every account connected (green dot)
 *   idle — still loading, the check failed, or no account linked yet
 */
export function indicatorModel(data) {
  const s = data?.summary;
  if (!s) return { tone: 'idle', count: 0, label: 'FleetEdge connection' };
  const others = data.otherAccounts || [];
  const deadOthers = others.filter((a) => a.state === 'NEEDS_RELINK');
  const count = (s.needsRelink || 0) + deadOthers.length;
  if (count > 0) {
    const fleetEdge = Array.from({ length: s.needsRelink || 0 }, () => ({}));
    return { tone: 'crit', count, label: accountsNeedReconnecting([...fleetEdge, ...deadOthers]) };
  }
  if (s.expiring > 0) {
    return {
      tone: 'warn',
      count: 0,
      label: `FleetEdge: ${plural(s.expiring, 'account expires', 'accounts expire')} soon`,
    };
  }
  if (others.length) return { tone: 'ok', count: 0, label: 'All GPS accounts connected' };
  if (!(data.accounts || []).length) {
    return { tone: 'idle', count: 0, label: 'FleetEdge: no account connected yet' };
  }
  return { tone: 'ok', count: 0, label: 'FleetEdge: all accounts connected' };
}

/** Accounts that stopped needing action between two payloads — for the "reconnected" toast. */
export function recoveredAccounts(before, after) {
  const was = new Map(
    allAccounts(before)
      .filter(needsAction)
      .map((a) => [String(a.accountId), a]),
  );
  if (!was.size || !after) return [];
  const nowById = new Map(allAccounts(after).map((a) => [String(a.accountId), a]));
  return [...was.values()].filter((a) => {
    const next = nowById.get(String(a.accountId));
    return next && !needsAction(next);
  });
}

/** "Ramesh (you)", "Ramesh, Priya" — who last linked an account. */
export function linkedByText(account) {
  const names = (account?.linkedBy || [])
    .map((l) => (l.isMe ? `${l.name || 'You'} (you)` : l.name))
    .filter(Boolean);
  return names.length ? names.join(', ') : null;
}

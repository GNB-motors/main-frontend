/**
 * The papers board, in words. Pure; tested in papersModel.test.js.
 *
 * The rules of this file:
 *  - a paper that will make it stays quiet (ON_TRACK is good, not loud);
 *  - only AT_RISK and EXPIRED shout;
 *  - every number carries the sentence that explains it.
 */

/** What kind of paper this is, in the owner's words. */
export const KIND_LABELS = Object.freeze({
  ETP_EXPIRY: 'Mineral eTP (pass)',
  EWB_EXPIRY: 'E-way bill',
  EWB_REJECT_WINDOW: 'E-way bill reject window',
  POD_MISSING: 'POD (proof of delivery)',
});

/** The state of one paper, in the owner's words. */
export const STATE_LABELS = Object.freeze({
  ON_TRACK: 'On track',
  AT_RISK: 'Will not make it',
  EXPIRED: 'Expired',
  ACTED: 'Acted on',
  ARRIVED: 'Truck arrived',
  CLOSED: 'Closed',
});

/** The tone of a state: good / watch / bad / info. */
export const STATE_TONES = Object.freeze({
  ON_TRACK: 'good',
  AT_RISK: 'watch',
  EXPIRED: 'bad',
  ACTED: 'info',
  ARRIVED: 'info',
  CLOSED: 'info',
});

/** Only these two shout. A pass that is on time never rings. */
export const isLoud = (state) => state === 'AT_RISK' || state === 'EXPIRED';

const humanize = (code) => {
  const text = String(code || '').replace(/_/g, ' ').trim();
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const kindLabel = (kind) => KIND_LABELS[kind] || humanize(kind);
export const stateLabel = (state) => STATE_LABELS[state] || humanize(state);
export const stateTone = (state) => STATE_TONES[state] || 'info';

/**
 * How long is left: "in 45 min", "in 2 h 10 m", "12 min ago". A paper with
 * no deadline says so — it never reads as zero.
 */
export function countdownText(deadlineAt, now = Date.now()) {
  if (!deadlineAt) return 'no deadline';
  const at = new Date(deadlineAt).getTime();
  if (Number.isNaN(at)) return 'no deadline';
  const diff = at - now;
  const minutes = Math.round(Math.abs(diff) / 60000);
  if (minutes < 1) return 'now';
  let text;
  if (minutes < 60) {
    text = `${minutes} min`;
  } else {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours < 24) {
      text = rest ? `${hours} h ${rest} min` : `${hours} h`;
    } else {
      const days = Math.floor(hours / 24);
      const restHours = hours % 24;
      text = restHours ? `${days} day ${restHours} h` : `${days} day${days === 1 ? '' : 's'}`;
    }
  }
  return diff >= 0 ? `in ${text}` : `${text} ago`;
}

const clockOf = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};

/**
 * When the truck is expected. A measured arrival gives a range (the usual
 * time and the late time); an unknown one says so plainly — we never claim
 * a paper is fine because we could not measure anything.
 */
export function etaText(eta) {
  const e = eta || {};
  if (e.status === 'MEASURED' && e.p50At) {
    const usual = clockOf(e.p50At);
    const late = clockOf(e.p90At);
    return {
      main: `Arrival about ${usual}`,
      detail: late ? `Could be as late as ${late}. ${e.reason || ''}`.trim() : e.reason || '',
      unknown: false,
    };
  }
  return {
    main: "We can't tell if the truck will make it — check",
    detail: e.reason || 'No arrival estimate is available for this truck yet.',
    unknown: true,
  };
}

/** What the autopilot did, or why it did nothing. */
export function autopilotText(autopilot) {
  const a = autopilot || {};
  if (a.started) return 'Autopilot is on it — the paper is being extended on the portal.';
  return a.reason || 'The autopilot has not been asked to act on this paper.';
}

/** The explanation under a number: a sentence, or a sentence and its basis. */
export function whyText(why) {
  if (!why) return '';
  if (Array.isArray(why)) return why.filter(Boolean).join(' ');
  if (typeof why === 'string') return why;
  if (why.text) return [why.text, why.basis].filter(Boolean).join(' ');
  return '';
}

/** The groups of the board — the loud ones first, the quiet ones last. */
export function groupsOf(items) {
  const order = [
    {
      key: 'needs-you',
      title: 'Needs you now',
      tone: 'watch',
      match: (p) => p.state === 'AT_RISK',
    },
    {
      key: 'expired',
      title: 'Expired — the paper is no longer valid',
      tone: 'bad',
      match: (p) => p.state === 'EXPIRED',
    },
    {
      key: 'on-track',
      title: 'On track — nothing to do',
      tone: 'good',
      match: (p) => p.state === 'ON_TRACK',
    },
    {
      key: 'settled',
      title: 'Settled',
      tone: 'info',
      match: (p) => !['AT_RISK', 'EXPIRED', 'ON_TRACK'].includes(p.state),
    },
  ];
  return order
    .map((group) => ({ ...group, items: (items || []).filter(group.match) }))
    .filter((group) => group.items.length > 0);
}

/** The label of an action button. */
export const actionLabel = (action) => action?.label || humanize(action?.code);

/** A rejection is never a one-click act: it needs a reason first. */
export const isRejectAction = (action) => action?.code === 'REJECT_EWB';

/** The wording of an action's answer, per the contract of the call. */
export function actionResultText(code, result) {
  const res = result || {};
  if (code === 'REJECT_EWB') return res.text || res.message || 'Rejected.';
  if (code === 'EXTEND_EWB') return res.text || res.message || 'Extended.';
  if (code === 'ACCEPT_EWB') return res.text || res.message || 'Accepted.';
  return res.message || 'Done.';
}

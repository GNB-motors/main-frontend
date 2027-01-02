/**
 * The papers board, in words. Pure; tested in papersModel.test.js.
 *
 * Every function that returns words takes `t` from useCopy(PAPERS_COPY), so a
 * language change re-reads them.
 *
 *  - Unknown is said out loud: a paper with no end time never reads as zero, and
 *    an arrival nobody could work out never reads as "on time".
 *  - Times are IST, whatever the clock of the device says.
 */

const IST = 'Asia/Kolkata';
const MINUTE = 60_000;

const KIND_KEYS = Object.freeze({
  ETP_EXPIRY: 'kindEtp',
  EWB_EXPIRY: 'kindEwb',
  EWB_REJECT_WINDOW: 'kindReject',
  POD_MISSING: 'kindPod',
});
export const KINDS = Object.freeze(Object.keys(KIND_KEYS));

const STATE_KEYS = Object.freeze({
  AT_RISK: 'stateNeeds',
  EXPIRED: 'stateExpired',
  ON_TRACK: 'stateOnTrack',
  ACTED: 'stateExtended',
  ARRIVED: 'stateArrived',
  CLOSED: 'stateClosed',
  WINDOW_CLOSED: 'stateWindowClosed',
});

/** A tone only where a person has to act; a settled paper stays neutral. */
const STATE_TONES = Object.freeze({
  AT_RISK: 'warn',
  EXPIRED: 'bad',
  ON_TRACK: 'ok',
  ACTED: 'info',
});

const RUNNING = new Set(['AT_RISK', 'ON_TRACK', 'ACTED']);

/** 'truck_is late' → 'Truck is late': for a code or a server sentence we have no words for. */
export function sentence(value) {
  const text = String(value || '')
    .replace(/_/g, ' ')
    .trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

export const kindText = (kind, t) => (KIND_KEYS[kind] ? t(KIND_KEYS[kind]) : sentence(kind));
export const stateText = (state, t) => (STATE_KEYS[state] ? t(STATE_KEYS[state]) : sentence(state));
export const stateTone = (state) => STATE_TONES[state] || 'neutral';

const timeOf = (value) => {
  if (!value) return null;
  const at = new Date(value).getTime();
  return Number.isNaN(at) ? null : at;
};

/**
 * The state to show. The engine stops watching a reject window the minute it
 * shuts, so the row keeps its last state (AT_RISK) for good; the clock is what
 * says that there is nothing left to decide.
 */
export function shownState(paper, now = Date.now()) {
  const end = timeOf(paper.deadlineAt);
  const shut = end != null && end <= now;
  if (paper.kind === 'EWB_REJECT_WINDOW' && paper.state !== 'CLOSED' && shut)
    return 'WINDOW_CLOSED';
  return paper.state;
}

/** Nothing is left to do. A bill can still be rejected after its truck has arrived. */
function isOver(paper, now) {
  const state = shownState(paper, now);
  if (state === 'ARRIVED') return paper.kind !== 'EWB_REJECT_WINDOW';
  return state === 'CLOSED' || state === 'WINDOW_CLOSED';
}

/** "4 Dec, 5:30 pm" in IST; the year only when it is not this year. '' when unreadable. */
export function whenText(value, locale = 'en-IN', now = Date.now()) {
  const at = timeOf(value);
  if (at == null) return '';
  const yearOf = (ms) =>
    new Date(ms).toLocaleDateString('en-IN', { year: 'numeric', timeZone: IST });
  return new Date(at).toLocaleString(locale, {
    day: 'numeric',
    month: 'short',
    ...(yearOf(at) === yearOf(now) ? {} : { year: 'numeric' }),
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: IST,
  });
}

/** A length of time in its two largest units: "45 min", "2 h 10 min", "3 d 4 h". */
export function durationText(ms, t) {
  const minutes = Math.round(Math.abs(ms) / MINUTE);
  if (minutes < 60) return t('durMin', { m: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const m = minutes % 60;
    return m ? t('durHourMin', { h: hours, m }) : t('durHour', { h: hours });
  }
  const h = hours % 24;
  const d = Math.floor(hours / 24);
  return h ? t('durDayHour', { d, h }) : t('durDay', { d });
}

/** How long is left on a paper, and how loud that is. */
export function timeLeft(paper, now, t) {
  const state = shownState(paper, now);
  if (isOver(paper, now)) return { text: '—', tone: 'neutral' };
  const end = timeOf(paper.deadlineAt);
  if (end == null) return { text: t('noEnd'), tone: 'neutral' };
  const tone = state === 'AT_RISK' || state === 'EXPIRED' ? stateTone(state) : 'neutral';
  if (Math.abs(end - now) < MINUTE / 2) return { text: t('now'), tone };
  const time = durationText(end - now, t);
  if (end > now) return { text: t('left', { time }), tone };
  return { text: t(paper.kind === 'POD_MISSING' ? 'lateBy' : 'ago', { time }), tone };
}

/**
 * When the truck gets there. `late` is the time between the end of the paper and
 * the latest arrival, when the truck may come after the paper runs out.
 */
export function arrival(paper, now, t, locale) {
  const reason = sentence(paper.eta?.reason);
  if (paper.kind === 'POD_MISSING' || paper.state === 'ARRIVED') {
    return { text: t('arrived'), known: true, latest: '', late: null, reason: '' };
  }
  const usual = whenText(paper.eta?.p50At, locale, now);
  if (paper.eta?.status !== 'MEASURED' || !usual) {
    return {
      text: t('arrivalUnknown'),
      known: false,
      latest: '',
      late: null,
      reason: reason || t('arrivalUnknownWhy'),
    };
  }
  const end = timeOf(paper.deadlineAt);
  const latestAt = timeOf(paper.eta.p90At);
  const over = end != null && latestAt != null ? latestAt - end : 0;
  return {
    text: usual,
    known: true,
    latest: whenText(paper.eta.p90At, locale, now),
    late: over >= MINUTE ? durationText(over, t) : null,
    reason,
  };
}

/** What the autopilot is doing. It never rejects a bill or records a POD: a person does. */
export function autopilot(paper, t) {
  if (paper.autopilot?.started)
    return { text: t('autopilotOn'), why: t('autopilotOnWhy'), on: true };
  if (paper.kind === 'EWB_REJECT_WINDOW' || paper.kind === 'POD_MISSING')
    return { text: t('autopilotNever'), why: t('autopilotNeverWhy'), on: false };
  return {
    text: t('autopilotOff'),
    why: sentence(paper.autopilot?.reason) || t('autopilotIdle'),
    on: false,
  };
}

const STATE_WHY = Object.freeze({
  EXPIRED: 'whyExpired',
  ON_TRACK: 'whyOnTrack',
  ACTED: 'whyExtended',
  ARRIVED: 'whyArrived',
  CLOSED: 'whyClosed',
  WINDOW_CLOSED: 'whyWindowClosed',
});

/** One sentence: why this paper is where it is. The server's own words when we have none. */
export function whyText(paper, now, t) {
  const state = shownState(paper, now);
  if (paper.kind === 'EWB_REJECT_WINDOW' && !isOver(paper, now)) return t('whyReject');
  if (state === 'AT_RISK') {
    if (paper.kind === 'POD_MISSING') return t('whyPod');
    const { known, late } = arrival(paper, now, t);
    if (!known) return t('whyUnknown');
    if (late) return t('whyLate', { time: late });
    return sentence(paper.why);
  }
  if (state === 'ON_TRACK' && paper.kind === 'POD_MISSING') return t('whyPodWait');
  return STATE_WHY[state] ? t(STATE_WHY[state]) : sentence(paper.why);
}

/** The tabs of the board, the loud ones first. Anything we have no tab for is settled. */
const TAB_OF_STATE = Object.freeze({
  AT_RISK: 'needs',
  EXPIRED: 'expired',
  ON_TRACK: 'onTrack',
});
export const TABS = Object.freeze(['needs', 'expired', 'onTrack', 'settled', 'all']);
export const tabOf = (paper, now) => TAB_OF_STATE[shownState(paper, now)] || 'settled';

/**
 * The papers of one tab: what is still running soonest first, what is over latest
 * first. "All" is the other tabs one after the other, so the urgent ones lead it.
 */
export function papersOfTab(papers, tab, now) {
  if (tab === 'all') {
    return TABS.filter((id) => id !== 'all').flatMap((id) => papersOfTab(papers, id, now));
  }
  const rows = papers.filter((paper) => tabOf(paper, now) === tab);
  const latestFirst = tab === 'expired' || tab === 'settled';
  return rows.sort((a, b) => {
    const [x, y] = [timeOf(a.deadlineAt), timeOf(b.deadlineAt)];
    if (x == null || y == null) return (x == null) - (y == null);
    return latestFirst ? y - x : x - y;
  });
}

/** `{ kind, query }` narrows the board; the query matches the truck or the paper number. */
export function filterPapers(papers, { kind = '', query = '' } = {}) {
  const wanted = query.replace(/\s+/g, '').toLowerCase();
  return papers.filter(
    (paper) =>
      (!kind || paper.kind === kind) &&
      (!wanted ||
        [paper.vehicleReg, paper.number].some((text) =>
          String(text || '')
            .replace(/\s+/g, '')
            .toLowerCase()
            .includes(wanted),
        )),
  );
}

/** What the stat cards say: counts per tab, kinds that need you, what runs out next. */
export function boardSummary(papers, now) {
  const counts = { needs: 0, expired: 0, onTrack: 0, settled: 0, all: papers.length };
  const needsByKind = new Map();
  let next = null;
  let lastExpired = null;
  papers.forEach((paper) => {
    const tab = tabOf(paper, now);
    counts[tab] += 1;
    if (tab === 'needs') needsByKind.set(paper.kind, (needsByKind.get(paper.kind) || 0) + 1);
    const end = timeOf(paper.deadlineAt);
    if (end == null) return;
    if (tab === 'expired' && (!lastExpired || end > timeOf(lastExpired.deadlineAt)))
      lastExpired = paper;
    const running = RUNNING.has(shownState(paper, now)) && end > now;
    if (running && (!next || end < timeOf(next.deadlineAt))) next = paper;
  });
  return { counts, needsByKind: [...needsByKind], next, lastExpired };
}

const CHANNEL_KEYS = Object.freeze({
  'push+whatsapp': 'chAppWhatsapp',
  PUSH: 'chApp',
  IN_APP: 'chApp',
  SMS: 'chSms',
  EMAIL: 'chEmail',
});

/** One event of the history: `{ title, text, sentTo, tone }`. */
export function eventText(event, t) {
  if (event.type !== 'RUNG') {
    return {
      title: event.type === 'ACT' ? t('evAutopilot') : t('evStatus'),
      text: sentence(event.text),
      sentTo: '',
      tone: event.type === 'ACT' ? 'info' : 'neutral',
    };
  }
  const channel = CHANNEL_KEYS[event.channel]
    ? t(CHANNEL_KEYS[event.channel])
    : sentence(event.channel);
  // The engine writes "3 people, sms: sent to 2"; the SMS half is a delivery note, not a person.
  const people = /^(\d+) people/.exec(event.to || '');
  const sms = /sms: sent to (\d+)/.exec(event.to || '');
  const who = people ? t('sentToPeople', { n: people[1] }) : event.to;
  return {
    title: event.rung ? t('evReminder', { n: event.rung }) : t('evReminderPlain'),
    text: sentence(event.text),
    sentTo: [channel, who, sms ? t('sentSms', { n: sms[1] }) : ''].filter(Boolean).join(' · '),
    tone: 'warn',
  };
}

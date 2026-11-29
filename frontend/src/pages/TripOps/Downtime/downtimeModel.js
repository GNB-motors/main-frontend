/**
 * Vehicle-down board maths on the client (plan P5, handoff doc §3.4). Pure;
 * tested in downtimeModel.test.js.
 *
 * Nothing here invents a number: time down is measured from the episode's own
 * start, loss so far is the server's `lossPerHour` × hours since `since`, and
 * when that rate is UNKNOWN the loss stays `—` with the reason the server gave.
 * There is no ₹/day constant anywhere (owner rule, decision A12).
 */
import { hoursBetween, hoursText, inr, measured, tagText, words } from '../shared/opsFormat';

/** The usual order of stages — NOT a required one: stages can be skipped or repeat. */
export const STAGES = [
  'BROKEN_ON_ROAD',
  'TOWING',
  'AT_WORKSHOP',
  'DIAGNOSING',
  'WAITING',
  'REPAIRING',
  'READY',
  'BACK_ON_ROAD',
];

export const KINDS = ['BREAKDOWN', 'PLANNED', 'UNKNOWN'];

const STAGE_WORDS = {
  BROKEN_ON_ROAD: 'Broken down on the road',
  TOWING: 'Being towed',
  AT_WORKSHOP: 'At the workshop',
  DIAGNOSING: 'Diagnosing',
  WAITING: 'Waiting',
  REPAIRING: 'Repairing',
  READY: 'Ready',
  BACK_ON_ROAD: 'Back on the road',
};

export function stageText(stage) {
  return STAGE_WORDS[stage] || words(stage) || 'Stage not set';
}

/** When the episode started counting, for the live tick. */
export function sinceOf(episode) {
  return episode?.since || episode?.startedAt || null;
}

/** Hours down: from the start to the end, or to now while open. */
export function hoursDown(episode, now = Date.now()) {
  if (!episode?.startedAt) return null;
  return hoursBetween(episode.startedAt, episode.endedAt || now);
}

/** The newest promise (by when it was recorded), or null. */
export function latestPromise(episode) {
  const list = Array.isArray(episode?.promises) ? episode.promises : [];
  if (!list.length) return null;
  return list
    .slice()
    .sort((a, b) => new Date(a.at || 0).getTime() - new Date(b.at || 0).getTime())
    .at(-1);
}

/**
 * How many times the promised ready time moved. The server's `promiseDrift`
 * wins; otherwise each promise after the first whose date differs counts once.
 */
export function promiseSlips(episode) {
  if (Number.isFinite(episode?.promiseDrift)) return episode.promiseDrift;
  const list = (Array.isArray(episode?.promises) ? episode.promises : [])
    .slice()
    .sort((a, b) => new Date(a.at || 0).getTime() - new Date(b.at || 0).getTime());
  let slips = 0;
  for (let i = 1; i < list.length; i += 1) {
    if (
      new Date(list[i].expectedReadyAt).getTime() !==
      new Date(list[i - 1].expectedReadyAt).getTime()
    ) {
      slips += 1;
    }
  }
  return slips;
}

/** What it waits for and since when, from the latest WAITING stage. */
export function waitingFor(episode) {
  if (episode?.currentStage !== 'WAITING') return null;
  const stages = Array.isArray(episode.stages) ? episode.stages : [];
  const last = stages.filter((s) => s.stage === 'WAITING').at(-1);
  const reason = episode.waitingFor || last?.waitReason || null;
  return {
    reason: reason ? tagText(reason) : null,
    path: reason?.path || null,
    since: last?.at || null,
  };
}

/** The cause in words: components, else the description, else null. */
export function causeText(episode) {
  const components = (episode?.cause?.components || []).map(tagText).filter(Boolean);
  if (components.length) return components.join(', ');
  return episode?.cause?.description || null;
}

/**
 * Loss so far = the server's lossPerHour × hours since `since`. Returns the
 * shape of opsFormat.measured: `{ text, unknown, estimated, why }`.
 */
export function lossSoFar(episode, now = Date.now()) {
  const rate = episode?.loss?.lossPerHour;
  const hours = hoursBetween(sinceOf(episode), episode?.endedAt || now);
  const base = measured(rate, inr);
  if (base.unknown || hours == null) {
    return {
      ...base,
      text: '—',
      unknown: true,
      estimated: false,
      why: base.unknown ? episode?.loss?.note || base.why : 'Start time not recorded',
    };
  }
  return { ...base, text: inr(Math.round(Number(rate.value) * hours)) };
}

export function isOverdue(episode) {
  return Boolean(episode?.overdue?.is);
}

/** Open episodes, longest down first (the board order until the loss maths lands). */
export function sortBoard(items = [], now = Date.now()) {
  return items.slice().sort((a, b) => (hoursDown(b, now) ?? -1) - (hoursDown(a, now) ?? -1));
}

/** The four stat cards above the board. */
export function boardStats(items = [], now = Date.now()) {
  const open = items.filter((e) => !e.endedAt);
  let longest = null;
  for (const e of open) {
    const h = hoursDown(e, now);
    if (h != null && (!longest || h > longest.hours)) longest = { hours: h, episode: e };
  }
  const waiting = open.filter((e) => e.currentStage === 'WAITING');
  const parts = waiting.filter((e) => /\/PARTS$/.test(waitingFor(e)?.path || '')).length;
  return {
    down: open.length,
    longest: longest
      ? { text: hoursText(longest.hours), reg: longest.episode.registrationNumber || null }
      : null,
    waitingParts: parts,
    waitingOther: waiting.length - parts,
    overdue: open.filter(isOverdue).length,
  };
}

/** p50 / p80 for one stats row; `—` with the reason when there is too little history. */
export function percentileText(row, key) {
  const value = row?.[key];
  if (value == null) return { text: '—', why: row?.unknownReason || 'Not enough history yet' };
  return { text: hoursText(value), why: null };
}

import { describe, expect, it } from 'vitest';
import { translate } from '../../i18n/translate';
import PAPERS_COPY from './copy';
import {
  arrival,
  autopilot,
  boardSummary,
  durationText,
  eventText,
  filterPapers,
  kindText,
  papersOfTab,
  shownState,
  stateText,
  stateTone,
  tabOf,
  timeLeft,
  whenText,
  whyText,
} from './papersModel';

const t = (key, vars) => translate(PAPERS_COPY, 'en', key, vars);
const NOW = new Date('2026-12-05T10:00:00Z').getTime();
const inMinutes = (minutes) => new Date(NOW + minutes * 60000).toISOString();
const paper = (over = {}) => ({
  id: 'p1',
  kind: 'EWB_EXPIRY',
  state: 'AT_RISK',
  deadlineAt: inMinutes(45),
  vehicleReg: 'WB01ZZ0001',
  number: '3312 0000 1111',
  eta: { status: 'UNKNOWN', p50At: null, p90At: null, reason: '' },
  autopilot: { started: false, reason: '' },
  actions: [],
  why: '',
  ...over,
});

describe('words of a paper', () => {
  it('names kinds and states in the owner’s words, and reads a new code as words', () => {
    expect(kindText('ETP_EXPIRY', t)).toBe('Mining pass (eTP)');
    expect(stateText('AT_RISK', t)).toBe('Needs you');
    expect(stateText('A_new_state', t)).toBe('A new state');
  });

  it('uses a loud tone only where a person has to act', () => {
    expect(['AT_RISK', 'EXPIRED', 'ARRIVED', 'CLOSED'].map(stateTone)).toEqual([
      'warn',
      'bad',
      'neutral',
      'neutral',
    ]);
  });

  it('writes times in IST, with the year only when it is another one', () => {
    expect(whenText('2026-12-05T12:00:00Z', 'en-IN', NOW)).toBe('5 Dec, 5:30 pm');
    expect(whenText('2025-12-05T12:00:00Z', 'en-IN', NOW)).toMatch(/2025/);
    expect(whenText('not-a-date')).toBe('');
    expect(whenText(null)).toBe('');
  });

  it('writes a length of time in its two largest units', () => {
    expect(durationText(45 * 60000, t)).toBe('45 min');
    expect(durationText(130 * 60000, t)).toBe('2 h 10 min');
    expect(durationText(120 * 60000, t)).toBe('2 h');
    expect(durationText(76 * 3600000, t)).toBe('3 d 4 h');
  });
});

describe('timeLeft', () => {
  const text = (over) => timeLeft(paper(over), NOW, t).text;

  it('counts down, then up, and never reads a missing end as zero', () => {
    expect(text()).toBe('45 min left');
    expect(text({ state: 'EXPIRED', deadlineAt: inMinutes(-12) })).toBe('12 min ago');
    expect(text({ kind: 'POD_MISSING', deadlineAt: inMinutes(-180) })).toBe('Late by 3 h');
    expect(text({ deadlineAt: inMinutes(0) })).toBe('Now');
    expect(text({ deadlineAt: null })).toBe('No end time');
    expect(text({ deadlineAt: 'not-a-date' })).toBe('No end time');
  });

  it('has no time left on a paper that is over, and stays quiet on one that is on track', () => {
    expect(text({ state: 'ARRIVED' })).toBe('—');
    expect(text({ state: 'CLOSED' })).toBe('—');
    expect(timeLeft(paper({ state: 'ON_TRACK' }), NOW, t).tone).toBe('neutral');
    expect(timeLeft(paper(), NOW, t).tone).toBe('warn');
  });
});

describe('a bill to accept or reject', () => {
  const bill = (over) => paper({ kind: 'EWB_REJECT_WINDOW', ...over });

  it('stops asking once the window is shut, whatever state the server left on it', () => {
    const shut = bill({ deadlineAt: inMinutes(-5) });
    expect(shownState(shut, NOW)).toBe('WINDOW_CLOSED');
    expect(tabOf(shut, NOW)).toBe('settled');
    expect(whyText(shut, NOW, t)).toMatch(/counts as accepted/);
  });

  it('can still be rejected after the truck has arrived, while the window is open', () => {
    const arrived = bill({ state: 'ARRIVED' });
    expect(timeLeft(arrived, NOW, t).text).toBe('45 min left');
    expect(whyText(arrived, NOW, t)).toMatch(/or reject it/);
  });

  it('only the reject window is closed by the clock: a late e-way bill keeps its state', () => {
    expect(shownState(paper({ deadlineAt: inMinutes(-5) }), NOW)).toBe('AT_RISK');
  });
});

describe('arrival and why', () => {
  const late = paper({
    eta: { status: 'MEASURED', p50At: inMinutes(40), p90At: inMinutes(125), reason: 'on the_road' },
  });

  it('says how late the truck may be, and why', () => {
    const eta = arrival(late, NOW, t);
    expect(eta).toMatchObject({ known: true, late: '1 h 20 min', reason: 'On the road' });
    expect(whyText(late, NOW, t)).toMatch(/up to 1 h 20 min after/);
  });

  it('never claims an arrival nobody worked out', () => {
    expect(arrival(paper(), NOW, t)).toMatchObject({ known: false, text: 'Not known' });
    expect(whyText(paper(), NOW, t)).toMatch(/cannot tell/);
    const noTime = paper({ eta: { status: 'MEASURED', p50At: null } });
    expect(arrival(noTime, NOW, t).known).toBe(false);
  });

  it('knows that a paper waiting for its POD has its truck there', () => {
    const pod = paper({ kind: 'POD_MISSING' });
    expect(arrival(pod, NOW, t).text).toBe('Arrived');
    expect(whyText(pod, NOW, t)).toMatch(/POD has not come in/);
    expect(whyText({ ...pod, state: 'ON_TRACK' }, NOW, t)).toMatch(/not late yet/);
  });

  it('falls back to the words of the server for a state it does not know', () => {
    expect(whyText(paper({ state: 'NEW', why: 'the portal is down' }), NOW, t)).toBe(
      'The portal is down',
    );
  });
});

describe('autopilot', () => {
  it('says what it is doing, or why it is not', () => {
    expect(autopilot(paper({ autopilot: { started: true } }), t).on).toBe(true);
    const off = autopilot(paper({ autopilot: { reason: 'no portal login yet' } }), t);
    expect(off).toMatchObject({ on: false, why: 'No portal login yet' });
    expect(autopilot(paper({ kind: 'POD_MISSING' }), t).text).toBe('Only you');
  });
});

describe('the board', () => {
  const board = [
    paper({ id: 'far', deadlineAt: inMinutes(300) }),
    paper({ id: 'near' }),
    paper({ id: 'old', state: 'EXPIRED', deadlineAt: inMinutes(-600) }),
    paper({ id: 'fresh', state: 'EXPIRED', deadlineAt: inMinutes(-10), kind: 'ETP_EXPIRY' }),
    paper({ id: 'fine', state: 'ON_TRACK', deadlineAt: inMinutes(20), number: '77' }),
    paper({ id: 'done', state: 'ARRIVED', deadlineAt: inMinutes(5) }),
    paper({ id: 'open', deadlineAt: null, kind: 'POD_MISSING' }),
  ];
  const ids = (rows) => rows.map((row) => row.id);

  it('puts what runs out first on top, and what ran out last on top', () => {
    expect(ids(papersOfTab(board, 'needs', NOW))).toEqual(['near', 'far', 'open']);
    expect(ids(papersOfTab(board, 'expired', NOW))).toEqual(['fresh', 'old']);
    expect(ids(papersOfTab(board, 'settled', NOW))).toEqual(['done']);
    expect(ids(papersOfTab(board, 'all', NOW))).toEqual([
      'near',
      'far',
      'open',
      'fresh',
      'old',
      'fine',
      'done',
    ]);
  });

  it('sums the board up, leaving finished papers out of what runs out next', () => {
    const summary = boardSummary(board, NOW);
    expect(summary.counts).toEqual({ needs: 3, expired: 2, onTrack: 1, settled: 1, all: 7 });
    expect(summary.needsByKind).toEqual([
      ['EWB_EXPIRY', 2],
      ['POD_MISSING', 1],
    ]);
    expect(summary.next.id).toBe('fine');
    expect(summary.lastExpired.id).toBe('fresh');
    expect(boardSummary([], NOW).next).toBeNull();
  });

  it('finds a paper by truck or number, with or without spaces', () => {
    expect(ids(filterPapers(board, { query: '33120000' }))).toHaveLength(6);
    expect(ids(filterPapers(board, { query: ' 77 ' }))).toEqual(['fine']);
    expect(ids(filterPapers(board, { query: 'wb01 zz', kind: 'ETP_EXPIRY' }))).toEqual(['fresh']);
  });
});

describe('eventText', () => {
  it('turns the delivery note of a reminder into who was told', () => {
    const event = {
      type: 'RUNG',
      rung: 3,
      channel: 'push+whatsapp',
      to: '4 people, sms: no SMS channel in this build',
      text: 'the truck may be late',
    };
    expect(eventText(event, t)).toEqual({
      title: 'Reminder 3 sent',
      text: 'The truck may be late',
      sentTo: 'App and WhatsApp · People told: 4',
      tone: 'warn',
    });
    expect(eventText({ ...event, to: '4 people, sms: sent to 2' }, t).sentTo).toMatch(
      /SMS sent: 2$/,
    );
  });

  it('names an act of the autopilot and a change of status', () => {
    expect(eventText({ type: 'ACT', text: 'asked' }, t).title).toBe('Autopilot');
    expect(eventText({ type: 'STATE', text: 'closed' }, t).title).toBe('Status changed');
  });
});

import { describe, expect, it } from 'vitest';
import {
  boardStats,
  causeText,
  hoursDown,
  latestPromise,
  lossSoFar,
  percentileText,
  promiseSlips,
  sortBoard,
  stageText,
  waitingFor,
} from './downtimeModel';

const NOW = new Date('2026-11-29T12:00:00Z').getTime();
const hoursAgo = (h) => new Date(NOW - h * 3600000).toISOString();

describe('downtimeModel', () => {
  it('measures time down from the episode start, to now while open', () => {
    expect(hoursDown({ startedAt: hoursAgo(5) }, NOW)).toBeCloseTo(5);
    expect(hoursDown({ startedAt: hoursAgo(5), endedAt: hoursAgo(2) }, NOW)).toBeCloseTo(3);
    expect(hoursDown({}, NOW)).toBeNull();
  });

  it('never makes up a loss when the rate is unknown', () => {
    const loss = lossSoFar(
      {
        startedAt: hoursAgo(10),
        loss: { lossPerHour: { value: null, basis: 'UNKNOWN', missing: ['tonnes'] } },
      },
      NOW,
    );
    expect(loss.text).toBe('—');
    expect(loss.unknown).toBe(true);
    expect(loss.why).toBe('Missing: tonnes');
  });

  it('ticks the loss from lossPerHour × hours since `since`', () => {
    const loss = lossSoFar(
      {
        startedAt: hoursAgo(10),
        since: hoursAgo(4),
        loss: { lossPerHour: { value: 250, basis: 'ESTIMATED' } },
      },
      NOW,
    );
    expect(loss.text).toBe('₹1,000');
    expect(loss.estimated).toBe(true);
  });

  it('counts promise slips and picks the newest promise', () => {
    const episode = {
      promises: [
        { expectedReadyAt: '2026-11-30T10:00:00Z', at: '2026-11-28T10:00:00Z' },
        { expectedReadyAt: '2026-12-01T10:00:00Z', at: '2026-11-29T09:00:00Z' },
        { expectedReadyAt: '2026-12-01T10:00:00Z', at: '2026-11-29T10:00:00Z' },
      ],
    };
    expect(promiseSlips(episode)).toBe(1);
    expect(latestPromise(episode).at).toBe('2026-11-29T10:00:00Z');
    expect(promiseSlips({ promiseDrift: 3 })).toBe(3);
  });

  it('reads what a waiting truck waits for', () => {
    const episode = {
      currentStage: 'WAITING',
      stages: [
        { stage: 'AT_WORKSHOP', at: hoursAgo(9) },
        { stage: 'WAITING', at: hoursAgo(6), waitReason: { path: 'DOWNTIME_WAIT/PARTS' } },
      ],
    };
    expect(waitingFor(episode)).toEqual({
      reason: 'Parts',
      path: 'DOWNTIME_WAIT/PARTS',
      since: hoursAgo(6),
    });
    expect(waitingFor({ currentStage: 'REPAIRING' })).toBeNull();
  });

  it('sorts the board longest down first and counts the stat cards', () => {
    const items = [
      { _id: 'a', registrationNumber: 'A1', startedAt: hoursAgo(2) },
      {
        _id: 'b',
        registrationNumber: 'B1',
        startedAt: hoursAgo(30),
        currentStage: 'WAITING',
        waitingFor: { path: 'DOWNTIME_WAIT/PARTS' },
        overdue: { is: true },
      },
      {
        _id: 'c',
        registrationNumber: 'C1',
        startedAt: hoursAgo(8),
        currentStage: 'WAITING',
        waitingFor: { path: 'DOWNTIME_WAIT/PAYMENT' },
      },
    ];
    expect(sortBoard(items, NOW).map((e) => e._id)).toEqual(['b', 'c', 'a']);
    expect(boardStats(items, NOW)).toEqual({
      down: 3,
      longest: { text: '1 d 6 h', reg: 'B1' },
      waitingParts: 1,
      waitingOther: 1,
      overdue: 1,
    });
    expect(boardStats([], NOW).longest).toBeNull();
  });

  it('writes stages and causes in words', () => {
    expect(stageText('AT_WORKSHOP')).toBe('At the workshop');
    expect(causeText({ cause: { components: [{ path: 'COMPONENT/CLUTCH' }] } })).toBe('Clutch');
    expect(causeText({ cause: { components: [], description: 'Radiator leak' } })).toBe(
      'Radiator leak',
    );
    expect(causeText({})).toBeNull();
  });

  it('shows — with the reason when a percentile has too little history', () => {
    expect(
      percentileText({ p50Hours: null, unknownReason: '3 closed repairs' }, 'p50Hours'),
    ).toEqual({ text: '—', why: '3 closed repairs' });
    expect(percentileText({ p80Hours: 26 }, 'p80Hours').text).toBe('1 d 2 h');
  });
});

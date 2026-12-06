import { describe, it, expect } from 'vitest';
import { parseWith } from './validate.js';

const parseBoard = (data) =>
  parseWith('papersBoardSchema', () => import('./papers.schema.js'), data);
const parseHistory = (data) =>
  parseWith('papersHistorySchema', () => import('./papers.schema.js'), data);

describe('papers.schema.js', () => {
  it('accepts the board as the API sends it', async () => {
    const data = {
      items: [
        {
          id: 'p1',
          kind: 'ETP_EXPIRY',
          state: 'AT_RISK',
          rung: 1,
          deadlineAt: '2026-12-05T22:05:00.000Z',
          vehicleReg: 'WB11A1234',
          loadId: 'L1',
          paper: { number: 'MINE-1', label: 'Mineral' },
          eta: { status: 'UNKNOWN', p50At: null, p90At: null, reason: '' },
          autopilot: { started: false, reason: 'No portal login yet' },
          actions: [
            { code: 'EXTEND', label: 'Extend', method: 'POST', path: '/etp/passes/L1/P1/extended' },
          ],
          why: 'The truck is 40 km behind',
        },
      ],
      counts: { AT_RISK: 1, ON_TRACK: 2, EXPIRED: 0, ACTED: 3 },
      asOf: '2026-12-05T22:05:00.000Z',
    };
    expect(await parseBoard(data)).toEqual(data);
  });

  it('accepts a board that leaves every field out', async () => {
    const data = { items: [{ id: 'p2' }] };
    expect(await parseBoard(data)).toEqual(data);
  });

  it('accepts the history of one paper', async () => {
    const data = {
      events: [
        {
          at: '2026-12-05T22:05:00.000Z',
          type: 'EXTENDED',
          rung: 1,
          channel: 'WHATSAPP',
          to: '+919000000000',
          text: 'The pass was extended.',
        },
      ],
    };
    expect(await parseHistory(data)).toEqual(data);
  });

  it('rejects a board whose papers are not a list', async () => {
    await expect(parseBoard({ items: 'none' })).rejects.toThrow();
  });

  it('rejects a history event whose rung is not a number', async () => {
    await expect(parseHistory({ events: [{ rung: { first: 1 } }] })).rejects.toThrow();
  });
});

import { describe, expect, it } from 'vitest';
import {
  STATES,
  matchesPaperFilter,
  paperChips,
  paperFilterValue,
  parsePaperFilter,
  vehicleStates,
} from './paperFilter';
import { DOC_COLS } from './vehicleDashboardLogic';

const NOW = new Date('2026-03-15T00:00:00.000Z');
const options = { cols: DOC_COLS, now: NOW };
const paper = (over) => ({ uploaded: true, ...over });
const rows = [
  {
    id: 'expired-unread',
    documents: { RC: paper({ expiryDate: '2026-03-01', isRejected: true }) },
  },
  { id: 'soon', documents: { NATIONAL_PERMIT: paper({ expiryDate: '2026-04-01' }) } },
  { id: 'unread', documents: { RC: paper({ isRejected: true }) } },
  { id: 'checked', documents: { RC: paper({ isVerified: true, expiryDate: '2027-03-15' }) } },
];
const listed = (value) => {
  const filter = parsePaperFilter(value);
  return rows.filter((row) => matchesPaperFilter(row, filter, options)).map((row) => row.id);
};

describe('paper filter', () => {
  it.each([
    'ALL',
    'EXPIRED_ANY',
    'EXPIRING_SOON',
    'MISSING_ANY',
    'TOCHECK_ANY',
    'EXPIRED_NATIONAL_PERMIT',
    'SOON_RC',
    'MISSING_ROAD_TAX',
    'TOCHECK_PUCC',
    'DOC_FITNESS',
    'OK_ANY',
    'OK_RC',
    'NODRIVER_ANY',
  ])('reads and writes %s', (value) => {
    expect(paperFilterValue(parsePaperFilter(value))).toBe(value);
  });

  it('takes an address it does not know as no filter', () => {
    expect(parsePaperFilter('SOMETHING_ELSE')).toEqual({ state: 'ALL', doc: 'ALL' });
  });

  it('lists each state', () => {
    expect(listed('EXPIRED_ANY')).toEqual(['expired-unread']);
    expect(listed('EXPIRING_SOON')).toEqual(['soon']);
    expect(listed('SOON_NATIONAL_PERMIT')).toEqual(['soon']);
    expect(listed('TOCHECK_ANY')).toEqual(['unread']);
    expect(listed('MISSING_RC')).toEqual(['soon']);
    expect(listed('DOC_RC')).toHaveLength(4);
  });

  it('lists the trucks that are OK, and those nobody drives', () => {
    const trucks = [
      { id: 'ok', driver: { id: 'd1' }, compliance: { key: 'OK' }, documents: rows[3].documents },
      { id: 'no-driver', driver: null, compliance: { key: 'UNKNOWN' }, documents: {} },
      // The drivers could not be loaded: that is not the same as "no driver".
      { id: 'not-loaded', driver: undefined, compliance: { key: 'UNKNOWN' }, documents: {} },
    ];
    const ids = (value) =>
      trucks
        .filter((row) => matchesPaperFilter(row, parsePaperFilter(value), options))
        .map((row) => row.id);
    expect(ids('OK_ANY')).toEqual(['ok']);
    expect(ids('OK_RC')).toEqual(['ok']);
    expect(ids('OK_FITNESS')).toEqual([]);
    expect(ids('NODRIVER_ANY')).toEqual(['no-driver']);
    const labels = (withDrivers) => vehicleStates(withDrivers).map((state) => state.label);
    expect(labels(true)).toContain('No driver');
    expect(labels(false)).not.toContain('No driver');
  });

  it('has the number of listed rows on every chip, for every document', () => {
    for (const doc of ['ALL', ...DOC_COLS.map((col) => col.key)]) {
      const chips = paperChips(rows, doc, options);
      expect(chips.map((chip) => chip.key)).toEqual(STATES.map((state) => state.key));
      for (const { key, count } of chips) {
        expect(count).toBe(listed(paperFilterValue({ state: key, doc })).length);
      }
    }
  });
});

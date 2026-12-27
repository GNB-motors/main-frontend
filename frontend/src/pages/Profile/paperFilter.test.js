import { describe, expect, it } from 'vitest';
import {
  STATES,
  matchesPaperFilter,
  paperChips,
  paperFilterValue,
  parsePaperFilter,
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
  { id: 'checked', documents: { RC: paper({ isVerified: true }) } },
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

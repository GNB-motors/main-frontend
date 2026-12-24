import { expect, it } from 'vitest';
import { fullTankRows } from './fullTankRows';

const range = { from: '2026-11-20', to: '2026-12-19' };
const cycle = (extra = {}) => ({
  _id: 'cycle-1',
  registrationNumber: 'WB11A1111',
  status: 'CLOSED',
  fullBasis: 'SLIP',
  open: { at: '2026-11-10T00:00:00Z', fillType: 'FULL_TANK', litres: 300 },
  close: { at: '2026-11-22T00:00:00Z', fillType: 'FULL_TANK', litres: 350 },
  km: { odo: 1200 },
  fuel: { bills: 700 },
  slipFuelL: 400, // Closing 350 L + a 50 L top-up, excluding opening 300 L.
  mileage: { tankToTank: 3 },
  ...extra,
});

it('keeps full rounds that opened before the selected dates and counts closing litres plus top-ups', () => {
  const [row] = fullTankRows([cycle()], range);
  expect(row).toMatchObject({ km: 1200, fuelForRound: 400, fuelBills: 700, kmPerLTankToTank: 3 });
  expect(row.km / row.fuelForRound).toBe(row.kmPerLTankToTank);
});

it('excludes open, partial, unconfirmed and malformed rounds even when they carry a km/L', () => {
  expect(
    fullTankRows(
      [
        cycle({ status: 'OPEN' }),
        cycle({ close: null }),
        cycle({ close: { at: '2026-11-22T00:00:00Z', fillType: 'PARTIAL' } }),
        cycle({
          fullBasis: null,
          open: { at: '2026-11-10T00:00:00Z' },
          close: { at: '2026-11-22T00:00:00Z' },
        }),
        cycle({ flags: ['FILL_TYPE_UNKNOWN'] }),
        cycle({ open: { at: 'bad-date' } }),
        cycle({ close: { at: '2026-11-09T00:00:00Z' } }),
      ],
      range,
    ),
  ).toEqual([]);
});

it('selects closing fills inclusively at the IST date boundaries and sorts latest first', () => {
  const at = (id, date) => cycle({ _id: id, close: { at: date, fillType: 'FULL_TANK' } });
  expect(
    fullTankRows(
      [
        at('start', '2026-11-19T18:30:00.000Z'),
        at('before', '2026-11-19T18:29:59.999Z'),
        at('end', '2026-12-19T18:29:59.999Z'),
        at('after', '2026-12-19T18:30:00.000Z'),
      ],
      range,
    ).map((row) => row.id),
  ).toEqual(['end', 'start']);
});

it('retains register MAIN rounds with their explicit basis without substituting window purchases for round diesel', () => {
  const [row] = fullTankRows(
    [cycle({ fullBasis: 'REGISTER_MAIN', cycleKey: 'reg|v1|start', slipFuelL: undefined })],
    range,
  );
  expect(row.fullBasis).toBe('REGISTER_MAIN');
  expect(row.fuelForRound).toBeNull();
  expect(row.fuelBills).toBe(700);
});

it('accepts older slip rows when both full fills are explicit but never infers a register basis', () => {
  expect(fullTankRows([cycle({ fullBasis: undefined })], range)[0].fullBasis).toBe('SLIP');
  expect(fullTankRows([cycle({ fullBasis: undefined, cycleKey: 'reg|v1|start' })], range)).toEqual(
    [],
  );
});

it('keeps confirmed full rounds with missing or implausible mileage available for checking', () => {
  const rows = fullTankRows(
    [
      cycle({ mileage: { tankToTank: null }, km: { odo: null } }),
      cycle({ _id: 'bad-odo', mileage: { tankToTank: 2000 } }),
    ],
    range,
  );
  expect(rows).toHaveLength(2);
  expect(rows[0].kmPerLTankToTank).toBeNull();
  expect(rows[1].kmPerLTankToTank).toBe(2000);
});

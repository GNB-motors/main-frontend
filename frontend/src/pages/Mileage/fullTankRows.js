import { rangeToParams } from './mileageDates';
import { mapFuelCycleRow } from './cycleRows';

const closedStatuses = new Set(['CLOSED', 'RECONCILED', 'UNRECONCILED_NO_LEDGER']);

/** Only closed rounds with a full-tank basis, selected by their closing fill. */
export function fullTankRows(records, range) {
  const bounds = rangeToParams(range);
  const from = bounds.from ? Date.parse(bounds.from) : -Infinity;
  const to = bounds.to ? Date.parse(bounds.to) : Infinity;
  return records
    .flatMap((record) => {
      if (!closedStatuses.has(record.status)) return [];
      const opened = Date.parse(record.open?.at);
      const closed = Date.parse(record.close?.at);
      if (!Number.isFinite(opened) || !Number.isFinite(closed) || closed <= opened) return [];
      if (closed < from || closed > to) return [];
      if (record.flags?.includes('FILL_TYPE_UNKNOWN')) return [];
      const fillTypes = [record.open?.fillType, record.close?.fillType];
      if (fillTypes.some((type) => type && type !== 'FULL_TANK')) return [];
      let basis = record.fullBasis;
      // Older slip rows can still prove both full fills explicitly. A register
      // row needs its own REGISTER_MAIN basis; a missing basis is never guessed.
      if (
        !basis &&
        !String(record.cycleKey ?? '').startsWith('reg|') &&
        fillTypes.every((type) => type === 'FULL_TANK')
      ) {
        basis = 'SLIP';
      }
      if (basis !== 'SLIP' && basis !== 'REGISTER_MAIN') return [];
      return [mapFuelCycleRow({ ...record, fullBasis: basis })];
    })
    .sort((a, b) => Date.parse(b.closeAt) - Date.parse(a.closeAt));
}

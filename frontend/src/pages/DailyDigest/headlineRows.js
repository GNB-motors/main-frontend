/**
 * Each "day in numbers" card shows a few headline rows; the rest sit behind
 * "Show all details". The headline is the section's preferred keys in order,
 * topped up from the remaining rows so a card is never left near-empty.
 */
export const HEADLINE_LIMIT = 3;

const HEADLINE_KEYS = {
  yesterdaysWork: ['trips', 'km', 'openTrips', 'onTimeArrivals'],
  moneyOut: ['dieselBillInr', 'tollInr', 'expenseRecordedInr', 'expensePendingInr'],
  trend: ['tripsChange', 'kmChange', 'trips', 'km'],
};

export default function headlineRows(rows, sectionId, limit = HEADLINE_LIMIT) {
  const list = Array.isArray(rows) ? rows : [];
  const preferred = (HEADLINE_KEYS[sectionId] || [])
    .map((key) => list.find((row) => row.key === key))
    .filter(Boolean)
    .slice(0, limit);
  const fill = list.filter((row) => !preferred.includes(row)).slice(0, limit - preferred.length);
  const picked = new Set([...preferred, ...fill]);
  return {
    headline: list.filter((row) => picked.has(row)),
    rest: list.filter((row) => !picked.has(row)),
  };
}

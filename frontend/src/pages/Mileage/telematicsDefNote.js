import { sendsEngineData } from '../../utils/vehicleSignals';

/** Short coverage note under the reported DEF total; unknown never becomes 0. */
export default function telematicsDefNote(row) {
  if (row?.defConsumedL == null && sendsEngineData(row?.signals) === false) return null;
  if (row?.defConsumedL == null) return 'DEF not reported';
  if (row.defCoverage === 'PARTIAL') {
    const pct =
      row.defExpectedHours > 0 ? (row.defCoverageHours / row.defExpectedHours) * 100 : null;
    return pct == null
      ? 'Partial data'
      : `Partial data · ${Math.min(99.9, pct).toFixed(1)}% covered`;
  }
  return null;
}

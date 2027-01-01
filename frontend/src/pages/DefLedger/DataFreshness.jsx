import { formatDateTimeIST } from '../../utils/dateUtils';
import { defFreshness, FRESHNESS_LABEL, telemetryDayLabel } from './defLedgerFormat';

export default function DataFreshness({ vehicle }) {
  const { status, asOf } = defFreshness(vehicle);
  const stale = status === 'STALE';
  return (
    <div className="def-freshness">
      {asOf ? (
        <span className="def-freshness-time">
          <time dateTime={new Date(asOf).toISOString()} title={`${formatDateTimeIST(asOf)} IST`}>
            {telemetryDayLabel(asOf)}
          </time>
        </span>
      ) : status !== 'NO_DATA' ? (
        <span className="def-freshness-missing">Telemetry date unavailable</span>
      ) : null}
      {status !== 'RECENT' ? (
        <span
          className={`def-freshness-pill ${
            stale ? 'def-freshness-pill--stale' : 'def-freshness-pill--none'
          }`}
          title={
            stale
              ? 'Telemetry is out of date. The figures reflect the data-as-of timestamp.'
              : 'Freshness is based on telemetry coverage, independently of calculation time.'
          }
        >
          {FRESHNESS_LABEL[status]}
        </span>
      ) : null}
    </div>
  );
}

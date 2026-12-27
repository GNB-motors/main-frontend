import Ico from '../../routeHubIcons.jsx';
import { RowsSkeleton } from '../../routeHubShared.jsx';
import { OS_THRESHOLD } from './overviewConstants.js';
import Gauge from './Gauge.jsx';
import GaugeSkeleton from './GaugeSkeleton.jsx';

export default function OverspeedModule({ go, first, periodLabel, overspeed, vehicles }) {
  const totals = overspeed?.totals || {};
  return (
    <div className="card">
      <div
        className="mhead"
        style={{ '--c': 'var(--tone-warn)', '--tint': 'var(--tone-warn-tint)' }}
      >
        <span className="mic">
          <Ico n="gauge" s={18} />
        </span>
        <div className="mt">
          <h3>Overspeed audit</h3>
          <div className="ms">
            Sustained over {OS_THRESHOLD} km/h · last {periodLabel}
          </div>
        </div>
        <button
          type="button"
          className="go"
          aria-label="Open overspeed audit"
          onClick={() => go('overspeed')}
        >
          <Ico n="arrowUR" s={15} />
        </button>
      </div>
      {first ? (
        <>
          <GaugeSkeleton />
          <RowsSkeleton n={3} />
        </>
      ) : overspeed ? (
        <Gauge
          peak={totals.peakSpeedKmh || 0}
          eventCount={totals.eventCount || 0}
          flagged={totals.vehiclesFlagged || 0}
          vehicleCount={totals.vehicleCount || vehicles.length}
        />
      ) : (
        <div className="empty">
          <b>Overspeed could not be loaded</b>
          <span>This is not an all-clear. Press refresh to try again.</span>
        </div>
      )}
      <div className="rows">
        {(overspeed?.vehicles || [])
          .filter((v) => v.eventCount)
          .slice(0, 3)
          .map((v) => (
            <div className="row" key={v.vehicleId}>
              <span className="plate">{v.registrationNumber}</span>
              <span className="muted">
                {v.eventCount} event{v.eventCount > 1 ? 's' : ''}
              </span>
              <span className="sp" />
              <b style={{ color: 'var(--tone-warn)' }}>{v.peakSpeedKmh} km/h</b>
            </div>
          ))}
      </div>
    </div>
  );
}

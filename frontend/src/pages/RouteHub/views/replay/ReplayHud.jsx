import { fmtT } from '../../routeHubFormat';

export default function ReplayHud({ frame, limitKmh }) {
  // A fix with no speed reading shows "—" and never colours as overspeed.
  const speed = frame?.speed ?? null;
  const hasSpeed = typeof speed === 'number' && Number.isFinite(speed);

  return (
    <div className="ov hud">
      <div>
        <div className="k">Time</div>
        <div className="v" style={{ fontSize: 'var(--type-s)' }}>
          {frame ? fmtT(frame.at) : '—'}
        </div>
      </div>
      <div>
        <div
          className="k"
          title="The vehicle's own speedometer reading on this fix. Overspeed events use computed ground speed, so the two can differ."
        >
          Speed · device
        </div>
        <div
          className="v"
          style={{ color: hasSpeed && speed > limitKmh ? 'var(--tone-bad)' : 'inherit' }}
        >
          {hasSpeed ? speed : '—'}{' '}
          <span style={{ fontSize: 11, color: 'var(--fg-secondary)', fontWeight: 500 }}>km/h</span>
        </div>
      </div>
      <div>
        <div className="k">Covered</div>
        <div className="v">
          {frame?.km == null ? '—' : frame.km.toFixed(0)}{' '}
          <span style={{ fontSize: 11, color: 'var(--fg-secondary)', fontWeight: 500 }}>km</span>
        </div>
      </div>
    </div>
  );
}

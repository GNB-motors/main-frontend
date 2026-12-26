import Ico from '../../routeHubIcons.jsx';
import SpeedChart from './SpeedChart.jsx';

export default function SpeedTraceCard({ detail, setSelected, rangeLabel, thr, events }) {
  return (
    <div className="card s12">
      <div className="card-head">
        <button type="button" className="btn btn--sm" onClick={() => setSelected('')}>
          <Ico n="arrowL" s={14} />
          All vehicles
        </button>
        <span className="plate">{detail.registrationNumber}</span>
        <h3>Speed trace</h3>
        <span className="hint">{rangeLabel}</span>
        <span className="sp" />
        <div className="legend">
          <span>
            <i style={{ background: '#2F58EE' }} />
            Ground speed
          </span>
          <span>
            <i style={{ borderTop: '2px dashed #2F58EE', background: 'none' }} />
            Long gap / GPS catch-up
          </span>
          <span>
            <i style={{ background: '#C2323A' }} />
            Limit {thr} km/h
          </span>
          <span>
            <i style={{ background: 'rgba(229,104,107,.25)', height: 10 }} />
            Sustained event
          </span>
        </div>
      </div>
      <div className="chart">
        {detail.speedSeries?.length && detail.from && detail.to ? (
          <SpeedChart
            series={detail.speedSeries}
            events={events}
            threshold={thr}
            from={new Date(detail.from)}
            to={new Date(detail.to)}
          />
        ) : (
          <div className="empty">
            <b>No speed trace</b>
            <span>No usable ground-speed intervals for this vehicle in the window.</span>
          </div>
        )}
      </div>
      <p className="hint">
        Interval-average ground speed from the event calculation. GPS jumps are omitted; dashed
        intervals have uncertain timing. Events can include brief dips below the limit.
      </p>
    </div>
  );
}

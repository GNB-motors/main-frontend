import EmptyState from '../../../components/cluster/EmptyState';
import { formatINR, formatNum } from '../../../utils/formatters';

/** The trucks whose service is due or overdue, and what that costs. */
export default function NdDowntimeCard({ downtime }) {
  const vehicles = Array.isArray(downtime?.vehicles) ? downtime.vehicles : [];
  const exposure = downtime?.totalExposureInr ?? null;
  const partial = Boolean(downtime?.totalExposurePartial);
  return (
    <div className="nd-card">
      <div className="nd-card-head">
        <h2>Downtime risk</h2>
        <span className="nd-count-pill">{downtime ? formatNum(vehicles.length) : '—'}</span>
        <span className="nd-sp" />
        <span className="nd-hint">
          {formatINR(exposure)} {partial ? 'known exposure · partial' : 'at risk'}
        </span>
      </div>
      <div className="nd-ministats">
        <div className="nd-ministat">
          <div className="nd-k">Trucks at risk</div>
          <div className="nd-v">{downtime ? formatNum(vehicles.length) : '—'}</div>
        </div>
        <div className="nd-ministat">
          <div className="nd-k">Downtime cost</div>
          <div className="nd-v">
            {formatINR(exposure)}
            {exposure == null || partial ? (
              <span className="nd-reading-note">
                {partial ? 'Partial total; some exposure is unknown' : 'Not measured yet'}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      {!downtime || vehicles.length === 0 ? (
        <EmptyState
          title={downtime ? 'No truck is due for service' : 'Downtime risk is not available'}
          hint={
            downtime
              ? 'Trucks appear here when a service is due or overdue.'
              : 'Service and exposure readings have not been returned yet.'
          }
        />
      ) : (
        <div className="nd-tbl-wrap">
          <table className="nd-tbl">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Risk</th>
                <th className="nd-num">Exposure</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => (
                <tr key={vehicle?.id || vehicle?.registrationNumber}>
                  <td>
                    <span className="nd-plate">{vehicle?.registrationNumber}</span>
                  </td>
                  <td>
                    {vehicle?.risk === 'OVERDUE' ? 'Overdue' : 'Due soon'}
                    {vehicle?.daysUntilDue != null ? ` · ${Math.abs(vehicle.daysUntilDue)}d` : ''}
                  </td>
                  <td className="nd-num">{formatINR(vehicle?.exposureInr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

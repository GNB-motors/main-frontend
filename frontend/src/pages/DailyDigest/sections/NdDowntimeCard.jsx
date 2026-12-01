import { Check } from 'lucide-react';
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
        <span className="nd-count-pill">{formatNum(vehicles.length)}</span>
        <span className="nd-sp" />
        <span className="nd-hint" title={partial ? 'Some exposure is unknown' : undefined}>
          {formatINR(exposure)} at risk
        </span>
      </div>
      <div className="nd-ministats">
        <div className="nd-ministat">
          <div className="nd-k">Trucks at risk</div>
          <div className="nd-v">{formatNum(vehicles.length)}</div>
        </div>
        <div className="nd-ministat">
          <div className="nd-k">Downtime cost</div>
          <div className="nd-v" title={exposure == null ? 'Not measured yet' : undefined}>
            {formatINR(exposure)}
          </div>
        </div>
      </div>
      {vehicles.length === 0 ? (
        <div className="nd-empty">
          <span className="nd-ok">
            <Check size={22} />
          </span>
          <b>No truck is due for service</b>
          <span>Trucks appear here when a service is due or overdue.</span>
        </div>
      ) : (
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
                  {vehicle?.daysUntilDue != null
                    ? ` · ${Math.abs(vehicle.daysUntilDue)}d`
                    : ''}
                </td>
                <td className="nd-num">{formatINR(vehicle?.exposureInr)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}


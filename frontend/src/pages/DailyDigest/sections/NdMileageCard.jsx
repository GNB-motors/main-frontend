import { formatNum } from '../../../utils/formatters';

/** km/L → "4.9 km/L"; a number the server did not measure stays a dash. */
function kmpl(value) {
  return value == null ? '—' : `${formatNum(value, { decimals: 1 })} km/L`;
}

/** Every truck's mileage for the selected IST calendar-day window. */
export default function NdMileageCard({
  efficiency = null,
  days = 1,
  onDaysChange,
  loading = false,
  error = false,
  onRetry,
}) {
  const vehicles = Array.isArray(efficiency?.vehicles) ? efficiency.vehicles : [];
  return (
    <div className="nd-card" aria-busy={loading}>
      <div className="nd-card-head">
        <h2>Mileage</h2>
        <span className="nd-sp" />
        <div className="nd-mileage-filters" role="group" aria-label="Mileage period">
          {[
            [1, 'Today'],
            [7, '7 days'],
            [30, '30 days'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="nd-mileage-filter"
              aria-pressed={days === value}
              onClick={() => onDaysChange?.(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {loading ? (
        <p className="nd-unavailable" role="status">
          Loading mileage…
        </p>
      ) : error || !efficiency ? (
        <p className="nd-unavailable" role="status">
          Mileage is not available.{' '}
          {onRetry ? (
            <button type="button" className="underline" onClick={onRetry}>
              Try again
            </button>
          ) : null}
        </p>
      ) : vehicles.length ? (
        <div className="nd-tbl-wrap nd-mileage-scroll">
          <table className="nd-tbl">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th className="nd-num">Mileage</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => (
                <tr key={vehicle?.registrationNumber}>
                  <td>
                    <span className="nd-plate">{vehicle?.registrationNumber}</span>
                    {vehicle?.model ? (
                      <span className="nd-mileage-model">{vehicle.model}</span>
                    ) : null}
                  </td>
                  <td className="nd-num">{kmpl(vehicle?.kmpl)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="nd-unavailable">No vehicles in this fleet.</p>
      )}
    </div>
  );
}

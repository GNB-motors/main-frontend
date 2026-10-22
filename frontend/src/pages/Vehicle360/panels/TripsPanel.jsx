import { Link } from 'react-router-dom';
import useApi from '../../../hooks/useApi';
import AutoTripService from '../../../services/AutoTripService';
import PanelErrorBoundary from '../../../components/cluster/PanelErrorBoundary';
import EmptyState from '../../../components/cluster/EmptyState';
import { formatDateIST } from '../../../utils/dateUtils';

/**
 * Trips for THIS truck, from the same vehicle-scoped list the fleet AutoTrips
 * page reads (`GET /api/auto-trips?vehicleId=`). It was a placeholder that
 * linked to the legacy trip register; the endpoint was already there.
 *
 * SAP is the plant contract's kilometres and only reaches OWNER/MANAGER/
 * SUPER_ADMIN — the server strips it otherwise. So a driver sees the trip and
 * no SAP column rather than a fabricated one, and the caption below says why
 * rather than leaving a mystery gap.
 */
export default function TripsPanel({ vehicleId, registrationNumber }) {
  const { data, loading, error } = useApi(
    (signal) => AutoTripService.list({ vehicleId, limit: 50 }, { signal }),
    [vehicleId],
    { enabled: Boolean(vehicleId) },
  );

  const items = data?.items || data?.results || (Array.isArray(data) ? data : []) || [];
  const sapAllowed = items.some((t) => t.sap);

  if (!vehicleId) {
    return (
      <EmptyState
        title="No fleet-master record for this truck"
        hint="Trips are detected from GPS and stored against the vehicle, so a registration the fleet master does not know cannot have any. Add the vehicle to the fleet first, then its detected trips will appear here."
      />
    );
  }

  return (
    <PanelErrorBoundary name="vehicle-trips">
      <div className="v360-panel v360-panel--single">
        <section className="v360-card">
          <div className="v360-card-head">
            <p className="v360-card-title">Trips</p>
            <span className="v360-card-lede">
              {registrationNumber
                ? `Detected from GPS for ${registrationNumber}. `
                : 'Detected from GPS. '}
              <Link to="/auto-trips" className="v360-link">
                Fleet trip list →
              </Link>
            </span>
          </div>

          {loading && !data ? (
            <EmptyState title="Loading trips…" />
          ) : error ? (
            <EmptyState
              title="Could not load this truck's trips"
              hint="The vehicle-scoped trip list did not complete. Trips appear once the server's nightly detection has run and this truck has GPS history to detect from."
            />
          ) : items.length === 0 ? (
            <EmptyState
              title="No trips detected for this truck"
              hint="Trips are detected from GPS stops and confirmed pickup/drop places — never declared. This list stays empty until the truck has GPS history the detector can read, and it can be forced to re-read the last 30 days of GPS from the fleet trip list."
            />
          ) : (
            <>
              <table className="v360-table">
                <thead>
                  <tr>
                    <th>Left</th>
                    <th className="is-num">Dropped</th>
                    <th>Pickup → drop</th>
                    <th className="is-num">km</th>
                    <th>Status</th>
                    {sapAllowed ? <th className="is-num">SAP km</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {items.map((t) => (
                    <tr key={t._id || t.id}>
                      <td>{formatDateIST(t.pickup?.departedAt || t.startAt)}</td>
                      <td className="is-num">{formatDateIST(t.arrivedAt || t.drop?.arrivedAt)}</td>
                      <td>
                        {[t.pickup?.placeName || t.pickup?.name, t.drop?.placeName || t.drop?.name]
                          .filter(Boolean)
                          .join(' → ') || '—'}
                      </td>
                      <td className="is-num">{t.km != null ? t.km : '—'}</td>
                      <td>{String(t.status || '—').replace(/_/g, ' ').toLowerCase()}</td>
                      {sapAllowed ? (
                        <td className="is-num">
                          {t.sap?.oneWay?.sapKm != null
                            ? t.sap.oneWay.sapKm
                            : (t.sap?.oneWay?.sapKmValues || []).join(' / ') || '—'}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="v360-card-lede">
                {sapAllowed
                  ? 'SAP km is the contract value for the lane, shown exactly as BD’s sheet lists it. A lane carrying more than one value shows every value — these are never averaged.'
                  : 'The SAP column is hidden on this account: the plant contract’s kilometres are only sent to owners and managers, so the column would be empty for everyone else. It is omitted rather than shown as a blank.'}
              </p>
            </>
          )}
        </section>
      </div>
    </PanelErrorBoundary>
  );
}
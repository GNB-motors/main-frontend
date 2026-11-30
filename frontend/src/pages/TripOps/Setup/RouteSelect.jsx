import { useApi } from '../../../hooks/useApi';
import ErpMasterService from '../../ErpMasters/ErpMasterService';

const routeName = (route) =>
  route.name ||
  [route.sourceLocation?.name, route.destLocation?.name].filter(Boolean).join(' → ') ||
  'Unnamed lane';

/** An optional lane from the route master. Blank = any lane. */
export default function RouteSelect({ id, value, onChange }) {
  const { data, loading, error } = useApi((signal) => ErpMasterService.getRoutes({ signal }), [], {
    scopeKey: 'route-master',
    cacheKey: 'ops-route-master',
    cacheMs: 60000,
  });
  return (
    <select
      id={id}
      className="tops-select"
      value={value || ''}
      disabled={loading}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">
        {loading ? 'Loading lanes…' : error ? 'Lanes could not load — any lane' : 'Any lane'}
      </option>
      {(data || []).map((route) => (
        <option key={route._id} value={route._id}>
          {routeName(route)}
        </option>
      ))}
    </select>
  );
}

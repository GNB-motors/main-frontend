import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import { tagOptions } from './tagOptions';
import './tripOps.css';

/**
 * A native select over one tag domain (COST, COMPONENT, DOWNTIME_WAIT, …).
 * The value is the tag PATH; build the API's TagRef with tagRefFor(tags, path).
 * `onTags` hands the loaded list to the parent when it needs the ids.
 */
export default function TagSelect({
  id,
  domain,
  value,
  onChange,
  onTags,
  placeholder = 'Choose…',
  required = false,
  disabled = false,
}) {
  const { data, loading, error } = useApi(
    async (signal) => {
      const res = await TripOpsService.listTags({ domain }, signal);
      onTags?.(res?.tags || []);
      return res;
    },
    [domain],
    { scopeKey: `tags:${domain}`, cacheKey: `ops-tags:${domain}`, cacheMs: 60000 },
  );
  const options = tagOptions(data?.tags || []);
  return (
    <select
      id={id}
      className="tops-select"
      value={value || ''}
      required={required}
      disabled={disabled || loading}
      onChange={(event) => onChange(event.target.value || null)}
    >
      <option value="">{loading ? 'Loading…' : error ? 'Tags could not load' : placeholder}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

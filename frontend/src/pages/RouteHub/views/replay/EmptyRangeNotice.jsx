import { useApi } from '../../../../hooks/useApi';
import { formatIst } from '../../../../utils/redesign/format';
import { LiveTrackingService } from '../../../LiveTracking/LiveTrackingService';

/** The range has no fix. Nothing failed, so it is said plainly, with where the truck was last seen. */
export default function EmptyRangeNotice({ registrationNumber }) {
  const { data } = useApi(
    (signal) => LiveTrackingService.getPositions({}, { signal }),
    [registrationNumber],
  );
  const last = (data ?? []).find((row) => row.registrationNumber === registrationNumber);
  const located = last?.eventDateTime && last.latitude != null && last.longitude != null;
  return (
    <div className="rtool-note" role="status">
      <b>No position fix in this range.</b>{' '}
      {located ? (
        <span>
          {`Last known position: ${formatIst(last.eventDateTime, { withDate: true })}, at ${last.latitude.toFixed(4)}, ${last.longitude.toFixed(4)}.`}
        </span>
      ) : (
        <span>Try another date range.</span>
      )}
    </div>
  );
}

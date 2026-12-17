import { useApi } from '@/hooks/useApi';
import { MileageApi } from './mileageApi';

/**
 * The fleet's telematics mileage for the hub's dates, read once for both the
 * top figures and the table. Off unless the Telematics view is open.
 */
export default function useTelematicsMileage(range, { enabled, branchId }) {
  return useApi(
    (signal) => MileageApi.telematicsMileage(range, signal),
    [range.from, range.to, branchId],
    {
      enabled,
      scopeKey: JSON.stringify([range.from, range.to, branchId]),
    },
  );
}

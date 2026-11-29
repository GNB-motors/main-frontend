import OpsEmpty from './OpsEmpty';

/**
 * What a card says when its /api/ops/v1 route answers 404. Access follows trip
 * access (tripOpsAccess.js), so a 404 here means the server does not serve
 * this part yet — not that someone has to switch it on.
 */
export default function OpsUnavailable({ what }) {
  return (
    <OpsEmpty title={`${what} not available yet`}>
      The server does not answer for this yet. It shows here as soon as the Trip Operations service
      is live.
    </OpsEmpty>
  );
}

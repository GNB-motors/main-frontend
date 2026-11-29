import OpsEmpty from './OpsEmpty';

/**
 * What a card says when its /api/ops/v1 route answers 404. Access follows trip
 * access (tripOpsAccess.js), so a 404 here means the server does not serve
 * this part yet — not that someone has to switch it on. Shown as an empty
 * state, never as a red error, and with no Try again: retrying cannot help
 * until the server serves it.
 */
export default function OpsUnavailable({ what = null, variant = 'table' }) {
  return (
    <OpsEmpty variant={variant} title={what ? `${what} not available yet` : 'Not available yet'}>
      The server does not answer for this yet. It shows here as soon as the Trip Operations service
      is live.
    </OpsEmpty>
  );
}

import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useApi } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import OpsError from '../../TripOps/shared/OpsError';
import OpsNote from '../../TripOps/shared/OpsNote';
import { Card, Skeleton } from '../settingsAtoms';
import PapersApi, { DEFAULT_LADDER } from '../../Papers/PapersService';
import './locationGst.css';

const EXPIRY_LABELS = ['First warning', 'Second warning', 'Last warning'];
const REJECT_LABELS = ['First warning', 'Second warning', 'Last warning'];

const whenOf = (value) => {
  if (!value) return 'never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'never';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

/**
 * The paper alerts of the whole business: is the eKhanij (eTP) autopilot signed
 * in, and when do the warning ladders ring.
 *
 * The ladder is in the owner's words — "90 minutes before it ends" — not in
 * rungs. It is a business choice, so it lives in settings and ships on.
 */
export default function PaperAlertsCard() {
  const autopilot = useApi((signal) => PapersApi.autopilot(signal), [], {
    scopeKey: 'papers:autopilot',
  });
  const ladder = useApi((signal) => PapersApi.ladder(signal), [], { scopeKey: 'papers:ladder' });

  const [expiry, setExpiry] = useState([...DEFAULT_LADDER.expiryLadderMinutes]);
  const [reject, setReject] = useState([...DEFAULT_LADDER.rejectLadderHours]);

  useEffect(() => {
    const data = ladder.data;
    if (!data) return;
    if (Array.isArray(data.expiryLadderMinutes)) setExpiry(data.expiryLadderMinutes.map(Number));
    if (Array.isArray(data.rejectLadderHours)) setReject(data.rejectLadderHours.map(Number));
  }, [ladder.data]);

  const save = useMutation((values) => PapersApi.saveLadder(values));

  const onSave = async () => {
    try {
      await save.mutate({ expiryLadderMinutes: expiry, rejectLadderHours: reject });
      toast.success('The warning ladder is saved.');
      ladder.refetch();
    } catch (error) {
      toast.error(error?.message || 'The ladder could not be saved.');
    }
  };

  const state = autopilot.data;
  const sessions = state?.sessions || [];

  return (
    <Card
      className="lgst-card"
      title="Paper alerts"
      foot="The autopilot watches the mineral eTP for you and rings when a pass is about to end. The ladder says how early each warning goes out."
    >
      {autopilot.loading && !state ? (
        <Skeleton rows={2} />
      ) : (
        <>
          {autopilot.error ? (
            <OpsError error={autopilot.error} onRetry={autopilot.refetch} />
          ) : (
            <div className="lgst-pad">
              <p className="lgst-check">
                <b>eKhanij (eTP):</b>{' '}
                {state?.loggedIn
                  ? 'signed in — the autopilot is watching the passes.'
                  : 'not signed in — nobody is watching the passes for you.'}
              </p>
              {sessions.length ? (
                <ul className="lgst-check">
                  {sessions.map((session) => (
                    <li key={session.installId || session.userName}>
                      {session.userName || 'A session'} · {session.state || 'unknown'} · last seen{' '}
                      {whenOf(session.lastSeenAt)}
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="lgst-check">
                Jobs in the queue: {state?.jobs?.queued ?? 0} · last done{' '}
                {whenOf(state?.jobs?.lastDoneAt)}
              </p>
            </div>
          )}

          <div className="lgst-pad">
            {ladder.error ? (
              <OpsNote tone="warn">
                The warning ladder could not be read, so the default is shown: {expiry.join(' / ')}{' '}
                minutes before a pass ends.
              </OpsNote>
            ) : null}
            <p className="lgst-check">
              <b>Before a pass ends:</b> the warning goes out this many minutes before the end.
            </p>
            <div className="tops-form">
              {EXPIRY_LABELS.map((label, index) => (
                <div className="tops-field" key={`expiry-${index}`}>
                  <label htmlFor={`lgst-expiry-${index}`}>{label}</label>
                  <input
                    id={`lgst-expiry-${index}`}
                    aria-label={`Minutes before the pass ends, ${label.toLowerCase()}`}
                    className="tops-input"
                    type="number"
                    min={0}
                    value={expiry[index] ?? ''}
                    onChange={(event) =>
                      setExpiry((prev) =>
                        prev.map((value, at) => (at === index ? Number(event.target.value) : value)),
                      )
                    }
                  />
                </div>
              ))}
            </div>
            <p className="lgst-check">
              <b>Before the reject window closes:</b> the warning goes out this many hours before.
            </p>
            <div className="tops-form">
              {REJECT_LABELS.map((label, index) => (
                <div className="tops-field" key={`reject-${index}`}>
                  <label htmlFor={`lgst-reject-${index}`}>{label}</label>
                  <input
                    id={`lgst-reject-${index}`}
                    aria-label={`Hours before the reject window closes, ${label.toLowerCase()}`}
                    className="tops-input"
                    type="number"
                    min={0}
                    value={reject[index] ?? ''}
                    onChange={(event) =>
                      setReject((prev) =>
                        prev.map((value, at) => (at === index ? Number(event.target.value) : value)),
                      )
                    }
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              className="tops-btn tops-btn--primary tops-btn--sm"
              disabled={save.loading}
              onClick={onSave}
            >
              {save.loading ? 'Saving…' : 'Save the ladder'}
            </button>
          </div>
        </>
      )}
    </Card>
  );
}

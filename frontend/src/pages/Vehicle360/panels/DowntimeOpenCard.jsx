import { Link } from 'react-router-dom';
import OpsCard from '../../TripOps/shared/OpsCard';
import OpsPill from '../../TripOps/shared/OpsPill';
import OpsRows from '../../TripOps/shared/OpsRows';
import { ago, dayTime, hoursText } from '../../TripOps/shared/opsFormat';
import {
  causeText,
  hoursDown,
  isOverdue,
  latestPromise,
  lossSoFar,
  promiseSlips,
  stageText,
  waitingFor,
} from '../../TripOps/Downtime/downtimeModel';

const BOARD = '/trip-ops/downtime';

/** The truck's open episode on its vehicle page, linking to the board's drawer. */
export default function DowntimeOpenCard({ episode, now }) {
  const wait = waitingFor(episode);
  const promise = latestPromise(episode);
  const slips = promiseSlips(episode);
  const loss = lossSoFar(episode, now);
  return (
    <OpsCard
      title="Down now"
      subtitle={`Since ${dayTime(episode.startedAt)}${episode.place?.name ? ` · ${episode.place.name}` : ''}`}
      actions={
        <Link className="tops-link" to={`${BOARD}?episode=${encodeURIComponent(episode._id)}`}>
          Open on the board →
        </Link>
      }
    >
      <div className="tops-figure">
        <strong>{hoursText(hoursDown(episode, now))}</strong>
        <span>down so far</span>
        {isOverdue(episode) ? (
          <OpsPill tone="bad" small title={episode.overdue?.reason || undefined}>
            Overdue
          </OpsPill>
        ) : null}
      </div>
      <OpsRows
        rows={[
          { label: 'Stage', value: stageText(episode.currentStage) },
          wait
            ? {
                label: 'Waiting for',
                value: `${wait.reason || 'Reason not given'}${wait.since ? ` · since ${ago(wait.since)}` : ''}`,
              }
            : null,
          { label: 'Cause', value: causeText(episode), missing: 'Not given yet' },
          {
            label: 'Promised ready',
            value: promise
              ? `${dayTime(promise.expectedReadyAt)}${slips ? ` · moved ${slips}×` : ''}`
              : null,
            missing: 'No promise yet',
            bad: slips >= 2,
          },
          {
            label: 'Loss so far',
            value: loss.unknown
              ? null
              : `${loss.text}${loss.estimated ? ` · ${loss.basisText.toLowerCase()}` : ''}`,
            missing: loss.why || 'Unknown',
          },
        ].filter(Boolean)}
      />
    </OpsCard>
  );
}

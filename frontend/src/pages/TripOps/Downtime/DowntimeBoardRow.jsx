import { Link } from 'react-router-dom';
import OpsPill from '../shared/OpsPill';
import { ago, dayTime, hoursText } from '../shared/opsFormat';
import {
  causeText,
  hoursDown,
  isOverdue,
  latestPromise,
  lossSoFar,
  promiseSlips,
  stageText,
  waitingFor,
} from './downtimeModel';

/** One open episode on the board. The row opens the episode drawer. */
export default function DowntimeBoardRow({ episode, now, onOpen }) {
  const down = hoursDown(episode, now);
  const wait = waitingFor(episode);
  const promise = latestPromise(episode);
  const slips = promiseSlips(episode);
  const loss = lossSoFar(episode, now);
  const cause = causeText(episode);
  const reg = episode.registrationNumber;
  const open = () => onOpen(episode._id);
  return (
    <tr
      tabIndex={0}
      aria-label={`${reg || 'Truck'} down ${hoursText(down)}, ${stageText(episode.currentStage)}. Open the episode.`}
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open();
        }
      }}
    >
      <td>
        {reg ? (
          <Link
            className="dtx-truck"
            to={`/vehicles/${encodeURIComponent(reg)}?tab=downtime`}
            onClick={(event) => event.stopPropagation()}
          >
            {reg}
          </Link>
        ) : (
          <span className="tops-chip">Truck not named</span>
        )}
      </td>
      <td>
        <div className="dtx-cell-stack">
          {cause ? <span>{cause}</span> : <span className="tops-chip">Cause not given</span>}
          <small>{episode.place?.name || 'Place not recorded'}</small>
        </div>
      </td>
      <td className="is-num">{hoursText(down)}</td>
      <td>
        <div className="dtx-cell-stack">
          <span>{stageText(episode.currentStage)}</span>
          {wait ? (
            <small>
              {wait.reason ? `For ${wait.reason.toLowerCase()}` : 'Reason not given'}
              {wait.since ? ` · since ${ago(wait.since)}` : ''}
            </small>
          ) : null}
        </div>
      </td>
      <td>
        {promise ? (
          <div className="dtx-cell-stack">
            <span>{dayTime(promise.expectedReadyAt)}</span>
            <small>
              {slips ? `Moved ${slips} ${slips === 1 ? 'time' : 'times'}` : 'Not moved'}
            </small>
          </div>
        ) : (
          <span className="tops-chip">No promise yet</span>
        )}
      </td>
      <td className="is-num" title={loss.why || undefined}>
        <span
          className={loss.unknown ? 'dtx-unknown' : loss.estimated ? 'dtx-estimated' : undefined}
        >
          {loss.text}
        </span>
      </td>
      <td>
        {isOverdue(episode) ? (
          <OpsPill tone="bad" small title={episode.overdue?.reason || undefined}>
            Overdue
          </OpsPill>
        ) : episode.confidence === 'SUSPECTED' ? (
          <OpsPill tone="warn" small>
            Suspected
          </OpsPill>
        ) : (
          <OpsPill small>On track</OpsPill>
        )}
      </td>
    </tr>
  );
}

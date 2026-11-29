import OpsEmpty from '../shared/OpsEmpty';
import { dayTime, tagText } from '../shared/opsFormat';
import { stageText } from './downtimeModel';

/**
 * What happened, in order. Stages are the usual order, not a required one:
 * a skipped stage simply is not here, and a repeated one (waiting twice for
 * parts) appears twice.
 */
export default function EpisodeStages({ stages = [], current }) {
  const list = stages
    .slice()
    .sort((a, b) => new Date(a.at || 0).getTime() - new Date(b.at || 0).getTime());
  if (!list.length) {
    return (
      <OpsEmpty compact title="No stage recorded yet">
        Set the first one below.
      </OpsEmpty>
    );
  }
  const lastId = list.at(-1)?._id;
  return (
    <ol className="dtx-stages" aria-label="Stages so far">
      {list.map((stage, index) => (
        <li
          key={stage._id || `${stage.stage}-${stage.at}-${index}`}
          className={stage._id === lastId && stage.stage === current ? 'is-current' : undefined}
        >
          <span>
            {stageText(stage.stage)}
            {stage.waitReason ? ` · for ${tagText(stage.waitReason).toLowerCase()}` : ''}
            {stage.note ? <small>{stage.note}</small> : null}
          </span>
          <time dateTime={stage.at || undefined}>{dayTime(stage.at)}</time>
        </li>
      ))}
    </ol>
  );
}

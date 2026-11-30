import OpsCard from './OpsCard';
import './tripOps.css';

/**
 * A stat card (skill §6.4): label as the card title, one big figure, its
 * qualifier, and a note pinned to the bottom so notes line up across the row.
 * `figure` is already formatted; pass `unknown` when it is `—`, `estimated`
 * when it is not measured (drawn dashed).
 */
export default function OpsStat({
  label,
  figure,
  qualifier,
  note,
  action = null,
  unknown = false,
  estimated = false,
  bad = false,
}) {
  const cls = [unknown && 'is-unknown', estimated && 'is-estimated', bad && 'is-bad']
    .filter(Boolean)
    .join(' ');
  return (
    <OpsCard title={label} actions={action}>
      <div className="tops-figure">
        <strong className={cls || undefined}>{figure}</strong>
        {qualifier ? <span>{qualifier}</span> : null}
      </div>
      {note ? <p className="tops-stat-note">{note}</p> : null}
    </OpsCard>
  );
}

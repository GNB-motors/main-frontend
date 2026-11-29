import { dayTime, tagText } from '../shared/opsFormat';
import './tripDetail.css';

/** One part of a document pack (before gate-out, at delivery): each paper on file or missing. */
export default function PackGroup({ title, items, dueBy }) {
  if (!items?.length) return null;
  return (
    <>
      <p className="tdx-check-group">
        {title}
        {dueBy ? ` · due ${dayTime(dueBy)}` : ''}
      </p>
      <div className="tdx-checklist">
        {items.map((item) => (
          <div key={item.kind?.path || tagText(item.kind)}>
            <span className={`tdx-check${item.present ? ' tdx-check--on' : ''}`} aria-hidden="true">
              {item.present ? '✓' : ''}
            </span>
            <span>{tagText(item.kind)}</span>
            <span className={item.present ? '' : 'tops-missing'}>
              {item.present ? 'On file' : 'Missing'}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

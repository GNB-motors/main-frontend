import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import headlineRows from '../headlineRows';

const Rows = ({ rows }) =>
  rows.map((row) => (
    <div key={row.key}>
      <dt>{row.label}</dt>
      <dd className={row.tone ? `db-kv-${row.tone}` : undefined}>{row.value}</dd>
    </div>
  ));

/**
 * A report card's label → value rows: the headline rows always show; the
 * rest and the foot lines (`details`) sit behind one full-width toggle at
 * the card's bottom (gnb-ui-design §6.15 expandable section). `open` is
 * owned by the panel so every card in the row opens and closes together.
 */
export default function ExpandableKv({ rows, sectionId, details = null, open, onToggle }) {
  const moreId = useId();
  const { headline, rest } = headlineRows(rows, sectionId);
  const hasMore = rest.length > 0 || Boolean(details);
  return (
    <>
      {headline.length ? (
        <dl className="db-kv">
          <Rows rows={headline} />
        </dl>
      ) : null}
      {hasMore ? (
        <>
          <div id={moreId} className="db-expand-body" hidden={!open}>
            {rest.length ? (
              <dl className="db-kv">
                <Rows rows={rest} />
              </dl>
            ) : null}
            {details}
          </div>
          <button
            type="button"
            className="db-expand"
            aria-expanded={open}
            aria-controls={moreId}
            onClick={onToggle}
          >
            <span>All details</span>
            <span className="db-expand-hint">
              {open ? 'Hide' : rest.length ? `Show ${rest.length} more` : 'Show'}
              <ChevronDown size={13} aria-hidden="true" />
            </span>
          </button>
        </>
      ) : null}
    </>
  );
}

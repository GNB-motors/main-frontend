import './tripCosts.css';

/** A measured figure in a table cell: the value, and its basis or reason under it. */
export default function CostMeasure({ view }) {
  if (!view) return <span className="tops-missing">—</span>;
  const cls = ['tcx-measure', view.estimated && 'is-estimated', view.unknown && 'is-unknown']
    .filter(Boolean)
    .join(' ');
  const note = view.unknown ? view.why : view.estimated ? view.basisText : null;
  return (
    <span className={cls} title={view.why || undefined}>
      <span>{view.text}</span>
      {note ? <small>{note}</small> : null}
    </span>
  );
}

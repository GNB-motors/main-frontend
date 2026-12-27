/** A filter that came with a link, in words, with the way to drop it. */
export default function FilterChip({ children, action, onClear }) {
  return (
    <div className="atx-filter-chip">
      <span>{children}</span>
      <button type="button" className="atx-inline-link" onClick={onClear}>
        {action}
      </button>
    </div>
  );
}

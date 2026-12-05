import './tripOps.css';

/**
 * Label left, value right (skill §6.7). A row is `{ label, value, missing?, bad?, mono? }`;
 * a null value reads `missing` (default "Not on record") in ink-5 — never blank, never 0.
 */
export default function OpsRows({ rows }) {
  return (
    <div className="tops-rows">
      {rows.map((row) => {
        const empty = row.value == null || row.value === '';
        const cls = [empty && 'tops-missing', row.bad && 'tops-bad', row.mono && 'tops-mono']
          .filter(Boolean)
          .join(' ');
        return (
          <div key={row.label}>
            <span>{row.label}</span>
            <span className={cls || undefined}>
              {empty ? row.missing || 'Not on record' : row.value}
            </span>
          </div>
        );
      })}
    </div>
  );
}

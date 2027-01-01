import { CircleCheck } from 'lucide-react';
import Link from '@/components/redesign/FleetLink';
import { formatIst } from '@/utils/redesign/format';
import { ActionLink } from './IssueGroup';

const SHOWN = 5;

/**
 * IssuesBriefing — what needs the owner now, one line per truck or account,
 * with the counts that narrow the table below.
 */
export default function IssuesBriefing({ briefing, checkedAt = null, onFilter }) {
  const rows = briefing.needsNow.slice(0, SHOWN);
  const more = briefing.needsNow.length - rows.length;
  const counts = [
    ['Needs you', briefing.needsYou, 'Trucks or accounts to act on', 'act'],
    ['Watch', briefing.watch, 'Trucks to keep an eye on', 'watch'],
    ['Trucks affected', briefing.vehicles, 'With at least one open issue', 'all'],
  ];
  return (
    <section className="intel-briefing" aria-label="Issues briefing">
      <div className="intel-briefing-copy">
        <h3 className="intel-briefing-title">Needs you now</h3>
        {rows.length ? (
          <ul className="intel-now">
            {rows.map((row) => (
              <li key={row.key} className="intel-now-row">
                <span className="intel-now-who">
                  {row.reg ? (
                    <Link to={`/vehicles/${encodeURIComponent(row.reg)}`} className="intel-link">
                      {row.name}
                    </Link>
                  ) : (
                    row.name
                  )}
                </span>
                <span className="intel-now-what">
                  {row.label}
                  {row.since ? (
                    <small>since {formatIst(row.since, { withDate: true })}</small>
                  ) : null}
                </span>
                <span className="intel-now-next">
                  {row.action?.to ? <ActionLink action={row.action} /> : row.action?.label}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="intel-now-none">
            <CircleCheck size={16} aria-hidden="true" />
            Nothing needs you right now.
          </p>
        )}
        {more > 0 ? (
          <button type="button" className="intel-now-more" onClick={() => onFilter('act')}>
            See {more} more
          </button>
        ) : null}
        {checkedAt ? (
          <small>
            Trucks checked {formatIst(checkedAt, { withDate: true })}. Accounts are checked when you
            open this page.
          </small>
        ) : null}
      </div>
      <div className="intel-briefing-kpis">
        {counts.map(([label, value, note, filter]) => (
          <button key={label} type="button" onClick={() => onFilter(filter)}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{note}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

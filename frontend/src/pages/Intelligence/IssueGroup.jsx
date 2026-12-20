import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ChevronDown, ChevronRight, MapPin, Phone, PlugZap } from 'lucide-react';
import Link from '@/components/redesign/FleetLink';
import ToneBadge from '@/components/redesign/ToneBadge';
import { formatIst, formatIstDate } from '@/utils/redesign/format';
import { RECONNECT_PATH, trackLink } from '@/utils/redesign/links';
import { mergeIssueRecords, shiftYmd } from './intelligenceModel';
import { toISTDateString } from '../../utils/dateUtils';

function actionTarget(action) {
  if (!action) return null;
  if (action.to) return action.to;
  if (action.kind === 'RECONNECT') return RECONNECT_PATH;
  return null;
}

export function ActionLink({ action, className = '' }) {
  const location = useLocation();
  const to = actionTarget(action);
  if (!to) return null;
  const Icon =
    action.kind === 'RECONNECT' ? PlugZap : action.kind === 'CALL_DEALER' ? Phone : MapPin;
  const label =
    action.label ||
    (action.kind === 'RECONNECT'
      ? 'Reconnect'
      : action.kind === 'CALL_DEALER'
        ? 'Call dealer'
        : 'See on map');
  const content = (
    <>
      <Icon size={14} aria-hidden="true" />
      {label}
    </>
  );
  if (String(to).startsWith('tel:')) {
    return (
      <a href={to} className={`intel-action ${className}`}>
        {content}
      </a>
    );
  }
  // Reconnect opens the FleetEdge Accounts page; tell it to return here, not
  // to Settings, when the user presses Back.
  const linkState =
    action.kind === 'RECONNECT' ? { backTo: `${location.pathname}${location.search}` } : undefined;
  return (
    <Link to={to} state={linkState} className={`intel-action ${className}`}>
      {content}
    </Link>
  );
}

/** One open issue's details, shown under its row. */
function IssueDetail({ issue, showAdvice, showDetail, history }) {
  const evidence = issue?.evidence ?? [];
  const ownAction = issue?.action?.to ? issue.action : null;
  // When the checks of one truck were given different advice, each check
  // keeps its own; when they agree, the advice is said once.
  const historyAdvices = new Set((history ?? []).map((row) => row?.advice).filter(Boolean));
  const adviceDiffers = historyAdvices.size > 1;
  const fallbackMap =
    !ownAction && issue?.registrationNumber
      ? {
          kind: 'OPEN_REPLAY',
          label: 'See the truck on the map',
          to: trackLink({ reg: issue.registrationNumber }),
        }
      : null;
  return (
    <div className="intel-issue-detail">
      {history?.length ? (
        <ul className="intel-issue-history" aria-label="Every finding of this truck">
          {history.map((record, index) => (
            <li key={`${record?.id ?? 'finding'}-${index}`}>
              <span className="intel-issue-history-when">
                {formatIst(record?.lastSeenAt, { withDate: true })}
              </span>
              <span className="intel-issue-history-text">{record?.detail}</span>
              {adviceDiffers && record?.advice ? (
                <span className="intel-issue-history-advice">{record.advice}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {showDetail && issue?.detail ? (
        <p className="intel-issue-detail-text">{issue.detail}</p>
      ) : null}
      {showAdvice && issue?.advice && !adviceDiffers ? (
        <p className="intel-issue-detail-text">
          <span className="font-semibold text-[var(--rd-ink)]">What to do: </span>
          {issue.advice}
        </p>
      ) : null}
      {evidence.length ? (
        <ul className="intel-evidence" aria-label="Evidence">
          {evidence.map((entry, index) => (
            <li key={`${entry?.at ?? index}-${index}`}>
              {/* The time is the link: no "Open on the map" repeated per line. */}
              {entry?.link?.to ? (
                <Link
                  to={entry.link.to}
                  className="intel-evidence-when intel-link"
                  aria-label={`Open on the map: ${formatIst(entry?.at, { withDate: true })}`}
                >
                  {formatIst(entry?.at, { withDate: true })}
                </Link>
              ) : (
                <span className="intel-evidence-when">
                  {formatIst(entry?.at, { withDate: true })}
                </span>
              )}
              <span className="intel-evidence-text">{entry?.text}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <ActionLink action={ownAction ?? fallbackMap} />
      </div>
    </div>
  );
}

/**
 * IssueGroup — every open issue of one kind, as one card.
 *
 * "No data · 8 trucks" with a compact table of the trucks, instead of eight
 * cards that each repeat the same advice. The advice is said once, in the
 * header; a row opens to its own detail, evidence and map link.
 */
const MEANINGS = {
  NO_DATA:
    'No recent vehicle readings were found by the reporting check. Inspect the account and tracker evidence to identify where the data gap begins.',
  GPS_FROZEN:
    'Position remained unchanged while other readings indicated movement. Check the recorded events before treating this as a GPS hardware fault.',
  GPS_JUMPS:
    'Position changes exceeded the detector’s plausibility checks. The linked replay shows the measurements behind each finding.',
  GPS_SILENT_MIDROAD:
    'The detector found a reporting gap during a run. Review the last position and subsequent readings.',
  FUEL_SENSOR_NOISY:
    'The detector found unstable tank readings. Review the sensor evidence before using these readings for fuel reconciliation.',
  FUEL_SENSOR_CALIBRATION:
    'Fuel measurements need calibration review against the recorded reference readings.',
  DEF_SENSOR:
    'The DEF check found readings requiring review. Sensor evidence is needed before attributing an SCR fault.',
  ACCOUNT_DISCONNECTED:
    'The connected telematics account needs attention. Vehicle reporting may depend on restoring that account.',
  ACCOUNT_EXPIRING:
    'Account access is approaching its reported expiry. Review the connection before access is interrupted.',
  WARNING_LAMP:
    'A vehicle warning lamp was reported. Review the specific lamp and its timestamp before arranging inspection.',
  BATTERY:
    'The battery check returned a finding. Inspect the reported voltage and operating conditions.',
  COOLANT:
    'The coolant check returned a temperature finding. Inspect the measurement and engine context.',
  SERVICE_DUE:
    'A recorded service interval or forecast needs attention. Review the odometer and due-date evidence.',
};

function ActivitySummary({ issue, endDay }) {
  const startDay = shiftYmd(endDay, -13);
  const observed = new Set(
    (issue.evidence || [])
      .map((entry) => toISTDateString(entry.at))
      .filter((day) => day && day >= startDay && day <= endDay),
  );
  const last = toISTDateString(issue.lastSeenAt);
  if (last && last >= startDay && last <= endDay) observed.add(last);
  const latest = [...observed].sort().at(-1);
  return (
    <span>
      {observed.size
        ? `Recorded on ${observed.size} of the last 14 days · last ${formatIstDate(`${latest}T12:00:00+05:30`)}`
        : 'No dated evidence in the last 14 days'}
    </span>
  );
}

export default function IssueGroup({ group, to }) {
  const [openIds, setOpenIds] = useState(() => new Set());
  // One row per truck: the same truck may come back with a record per check.
  const rows = group.rows ?? mergeIssueRecords(group.items);
  const headingId = `intel-issue-group-${group.kind}`;
  const endDay =
    toISTDateString(to ? `${String(to).slice(0, 10)}T12:00:00+05:30` : new Date()) ||
    toISTDateString(new Date());
  const columns = group.columns ?? [];
  const metric = columns[0];
  const step = group.sharedAction && !actionTarget(group.action) ? group.action?.label : null;
  const findings = group.items?.length ?? rows.length;
  const trucks = group.count ?? rows.length;
  const toggle = (id) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const meaningBlock = (
    <div className="intel-issue-meaning">
      <span>What it means</span>
      <p>
        {MEANINGS[group.kind] ||
          'Review each record’s measurements and evidence before confirming the cause.'}
      </p>
    </div>
  );
  const adviceBlock = group.advice ? (
    <p className="intel-issue-advice">
      <span>What to do</span>
      <span>{step ? `${step.replace(/[.!?]+$/, '')}.` : group.advice}</span>
    </p>
  ) : null;
  const actionBlock =
    group.sharedAction && actionTarget(group.action) ? (
      <div className="intel-issue-card-actions">
        <ActionLink action={group.action} className="intel-action--primary" />
      </div>
    ) : null;
  const recordsBlock = (
    <div className="intel-issue-records">
      <div
        className="intel-table-wrap intel-issue-scroll"
        role="region"
        aria-label={`${group.label} records`}
      >
        <table className="intel-table intel-reference-issue-table">
          <thead>
            <tr>
              <th className="intel-col-chevron">
                <span className="sr-only">Open</span>
              </th>
              <th>{group.isAccount ? 'Account' : 'Truck'}</th>
              <th>Evidence in the last 14 days</th>
              <th className="intel-num">{metric?.label || 'Occurrences'}</th>
              <th className="intel-num">{group.lastLabel || 'Last seen'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((issue) => {
              const subject = group.isAccount
                ? issue.accountName || 'Account name unavailable'
                : issue.registrationNumber || issue.accountName || issue.title;
              const open = openIds.has(issue.key);
              return (
                <IssueRecord
                  key={issue.key}
                  issue={issue}
                  subject={subject}
                  open={open}
                  onToggle={() => toggle(issue.key)}
                  metric={metric}
                  columns={columns}
                  endDay={endDay}
                  sharedAdvice={Boolean(group.advice)}
                />
              );
            })}
            {!rows.length ? (
              <tr>
                <td colSpan={5} className="intel-issue-no-results">
                  No records in this selection.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <section className="intel-issue-group" aria-labelledby={headingId} data-tone={group.severity}>
      <div className="intel-issue-summary">
        <div className="intel-issue-certainty">
          <ToneBadge tone={group.severity} />
          <span>○ System finding</span>
        </div>
        <header className="intel-issue-group-head">
          <h3 id={headingId}>{group.label}</h3>
          <span className="intel-issue-group-count">
            <span>{group.countLabel}</span>
            {group.range ? (
              <>
                {' '}
                · <span>{group.range}</span>
              </>
            ) : null}
            {findings > trucks ? (
              <>
                {' '}
                · <span className="intel-issue-group-findings">{findings} findings</span>
              </>
            ) : null}
          </span>
        </header>
        {meaningBlock}
        {adviceBlock}
        {actionBlock}
        <small className="intel-issue-method">
          Recorded days count the evidence returned. Other days do not confirm that checks passed.
        </small>
      </div>
      {recordsBlock}
    </section>
  );
}

function IssueRecord({ issue, subject, open, onToggle, metric, columns, endDay, sharedAdvice }) {
  // A truck with more than one check keeps them all inside its own row.
  const records = issue?.records ?? [issue];
  const merged = records.length > 1;
  return (
    <>
      <tr className={`intel-row${open ? ' intel-row--open' : ''}`} onClick={onToggle}>
        <td className="intel-col-chevron">
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </td>
        <td className="intel-subject">
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${subject}: ${open ? 'hide' : 'show'} details`}
            onClick={(event) => {
              event.stopPropagation();
              onToggle();
            }}
          >
            {subject}
          </button>
        </td>
        <td>
          <ActivitySummary issue={issue} endDay={endDay} />
        </td>
        <td className="intel-num">
          {metric ? (metric.read(issue) ?? '—') : (issue.occurrences ?? '—')}
        </td>
        <td className="intel-num intel-when">{formatIst(issue.lastSeenAt, { withDate: true })}</td>
      </tr>
      {open ? (
        <tr className="intel-row-detail" aria-label={`${subject} evidence`}>
          <td colSpan={5}>
            <div className="intel-reference-detail">
              <div>
                <IssueDetail
                  issue={issue}
                  showAdvice={!sharedAdvice}
                  showDetail={!merged}
                  history={merged ? records : null}
                />
                <span className="intel-issue-first-seen">
                  First seen {formatIst(issue.firstSeenAt, { withDate: true })} ·{' '}
                  {issue.occurrences ?? '—'} recorded occurrences
                  {merged ? ` · ${records.length} checks` : ''}
                </span>
                {columns.length > 1 ? (
                  <dl className="intel-issue-extra-metrics">
                    {columns.slice(1).map((column) => (
                      <div key={column.key}>
                        <dt>{column.label}</dt>
                        <dd>{column.read(issue) ?? '—'}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </div>
              {issue.registrationNumber ? (
                <Link
                  className="intel-link intel-open-truck"
                  to={`/vehicles/${encodeURIComponent(issue.registrationNumber)}`}
                >
                  Open truck →
                </Link>
              ) : null}
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

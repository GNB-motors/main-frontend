import { useApi } from '@/hooks/useApi';
import { formatDuration, formatNumber } from '@/utils/redesign/format';
import InfoTip from '@/components/redesign/InfoTip';
import IntelligenceKpi from './IntelligenceKpi';
import IntelligenceService from './IntelligenceService';
import {
  ISSUE_GROUPS,
  groupIssuesByKind,
  issueSubjects,
  selectIssueRows,
} from './intelligenceModel';
import { truncatedNoteFor } from './truncatedLists';

/** "8 trucks with no data" — the biggest reasons behind a count, in words. */
function reasonLine(items, max = 2) {
  const groups = groupIssuesByKind(items).slice(0, max);
  return groups.map((group) => `${group.label} on ${group.countLabel}`).join(' · ');
}

/** "GPS 43 · Engine lamps 7" — the watch list by what it is about. */
function groupLine(items, max = 2) {
  return ISSUE_GROUPS.map((group) => ({
    label: group.label,
    count: issueSubjects(items.filter((issue) => group.kinds.includes(issue?.kind))).size,
  }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, max)
    .map((entry) => `${entry.label} ${entry.count}`)
    .join(' · ');
}

function useInstanceSummary(kind, { from, to, vehicle, driver }) {
  const { data, loading, error } = useApi(
    (signal) =>
      IntelligenceService.getInstances({
        kind,
        from,
        to,
        vehicle,
        driver,
        page: 1,
        limit: 1,
        signal,
      }),
    [kind, from, to, vehicle, driver],
  );
  if (loading) return { state: 'loading' };
  if (error || !data || data.held || !data.summary) return { state: 'unknown', why: data?.why };
  return { state: 'ok', summary: data.summary, truncated: data.truncated };
}

/**
 * IntelligenceOverview — the five numbers at the top of the page.
 *
 * Every number is a real signal from the API: what needs the owner, how
 * many trucks are actually sending data, what to keep an eye on, and how
 * much speeding and off-route driving the period had. A tile opens the tab
 * that explains it.
 *
 * Once a driving task is selected the same five numbers collapse into one
 * quiet line, so the task, its period and its evidence are the first thing on
 * the screen (screen review S14).
 */
export default function IntelligenceOverview({
  summary,
  issues,
  issuesLoading = false,
  from,
  to,
  vehicle = '',
  driver = '',
  kind = '',
  onOpenTab,
  compact = false,
  breadcrumb = [],
}) {
  const overspeed = useInstanceSummary('overspeed', { from, to, vehicle, driver });
  const detours = useInstanceSummary('detour', { from, to, vehicle, driver });

  const issueItems = selectIssueRows(issues?.items ?? [], { vehicle, kind });
  const issuesKnown = Boolean(issues && !issues.held && !driver);
  const act = issueItems.filter((issue) => issue?.severity === 'act');
  const watch = issueItems.filter((issue) => issue?.severity === 'watch');
  const silent = groupIssuesByKind(issueItems.filter((issue) => issue?.kind === 'NO_DATA'))[0];
  const silentCount = silent?.count ?? 0;
  const fleetTrucks = summary?.fleet?.trucks;
  const disconnected = summary?.fleet?.disconnected ?? 0;

  const pending = issuesLoading
    ? 'Loading…'
    : driver
      ? 'Issue counts are not broken down by driver'
      : 'Issues are not available yet';

  // Trucks reporting: the fleet minus the trucks that went silent.
  let reportingValue = null;
  let reportingSuffix = null;
  let reportingContext = pending;
  let reportingTone = 'info';
  if (issuesKnown && vehicle) {
    reportingValue = silentCount ? 'Silent' : 'Yes';
    reportingContext = silentCount ? silent.range : 'Sent data in the last day';
    reportingTone = silentCount ? 'act' : 'good';
  } else if (issuesKnown && Number.isFinite(fleetTrucks)) {
    reportingValue = formatNumber(Math.max(0, fleetTrucks - silentCount));
    reportingSuffix = `of ${formatNumber(fleetTrucks)}`;
    reportingContext = silentCount
      ? `${silent.countLabel} ${silent.range ?? 'silent'}`
      : 'Every truck sent data in the last day';
    if (disconnected > 0) reportingContext += ` · ${disconnected} on a disconnected account`;
  } else if (issuesKnown) {
    reportingContext = 'Fleet size not received';
  }

  const overspeedSummary = overspeed.summary;
  const detourSummary = detours.summary;
  const detourKm = String(detourSummary?.why?.text ?? '').match(/about ([\d.,]+) km/i)?.[1];
  // The server says when it had to cut a list; the count behind it is then a
  // lower bound, so the reader is told.
  const detourCut = truncatedNoteFor(detours.truncated, ['detour']);

  const tiles = [
    {
      key: 'needs',
      label: 'Needs you',
      value: issuesKnown ? formatNumber(issueSubjects(act).size) : null,
      tone: issuesKnown ? (act.length ? 'act' : 'good') : 'info',
      context: issuesKnown
        ? issueSubjects(act).size
          ? reasonLine(act)
          : 'Nothing needs you right now'
        : pending,
      onOpen: () => onOpenTab?.('issues'),
      openLabel: `Needs you: ${issueSubjects(act).size} affected subjects. Open the issues`,
    },
    {
      key: 'reporting',
      label: 'Trucks reporting',
      value: reportingValue,
      suffix: reportingSuffix,
      tone: reportingTone,
      context: reportingContext,
      why: {
        text: 'A truck counts as silent when no reading has arrived for over a day while its telematics account is healthy, so the unit or its SIM has gone quiet.',
      },
      onOpen: () => onOpenTab?.('issues'),
      openLabel: 'Trucks reporting. Open the issues',
    },
    {
      key: 'watch',
      label: 'To watch',
      value: issuesKnown ? formatNumber(issueSubjects(watch).size) : null,
      tone: issuesKnown && watch.length ? 'watch' : 'info',
      context: issuesKnown ? (watch.length ? groupLine(watch) : 'Nothing to watch') : pending,
      onOpen: () => onOpenTab?.('issues'),
      openLabel: `To watch: ${issueSubjects(watch).size} affected subjects. Open the issues`,
    },
    {
      key: 'overspeed',
      label: 'Overspeed',
      value: overspeed.state === 'ok' ? formatNumber(overspeedSummary.count) : null,
      suffix: overspeed.state === 'ok' ? 'stretches' : null,
      tone: overspeed.state === 'ok' && overspeedSummary.count ? 'watch' : 'info',
      context:
        overspeed.state === 'ok'
          ? overspeedSummary.totalMin != null
            ? `${formatDuration(overspeedSummary.totalMin)} over the limit`
            : 'Time over the limit not measured'
          : overspeed.state === 'loading'
            ? 'Loading…'
            : 'Not available for this period',
      why: overspeedSummary?.why ?? null,
      onOpen: () => onOpenTab?.('overspeed'),
      openLabel: 'Overspeed. Open the overspeed list',
    },
    {
      key: 'detours',
      label: 'Detours',
      value: detours.state === 'ok' ? formatNumber(detourSummary.count) : null,
      suffix: detours.state === 'ok' ? 'runs' : null,
      tone: 'info',
      context: detourSummary
        ? [
            detourKm ? `${detourKm} km off the usual road` : 'Runs that left the usual road',
            detourCut,
          ]
            .filter(Boolean)
            .join(' · ')
        : overspeed.state === 'loading'
          ? 'Loading…'
          : 'Not available for this period',
      why: detourSummary?.why ?? null,
      onOpen: () => onOpenTab?.('detours'),
      openLabel: 'Detours. Open the detours list',
    },
  ];

  if (compact) {
    return (
      <section
        aria-label="This period at a glance"
        className="intel-kpi-strip intel-kpi-strip--compact"
      >
        {breadcrumb.length ? (
          <p className="intel-task-breadcrumb" aria-label="Where you are">
            {breadcrumb.map((part, index) => (
              <span key={part}>
                {index > 0 ? (
                  <span className="intel-task-breadcrumb-sep" aria-hidden="true">
                    {' › '}
                  </span>
                ) : null}
                {part}
              </span>
            ))}
          </p>
        ) : null}
        {driver ? (
          <p className="intel-task-breadcrumb" role="status">
            Issue counts are not broken down by driver.
          </p>
        ) : null}
        <ul className="intel-kpi-compact">
          {tiles.map((tile) => (
            <li key={tile.key}>
              <button type="button" onClick={tile.onOpen} aria-label={tile.openLabel}>
                <span>{tile.label}</span>
                <b>
                  {tile.value ?? '—'}
                  {tile.suffix ? <small>{tile.suffix}</small> : null}
                </b>
              </button>
              {tile.why?.text ? (
                <span className="intel-kpi-why">
                  <InfoTip
                    text={tile.why.text}
                    basis={tile.why.basis}
                    label={`About ${tile.label}`}
                  />
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section aria-label="This period at a glance" className="intel-kpi-strip">
      {tiles.map((tile) => (
        <IntelligenceKpi
          key={tile.key}
          label={tile.label}
          value={tile.value}
          suffix={tile.suffix}
          tone={tile.tone}
          context={tile.context}
          why={tile.why}
          onOpen={tile.onOpen}
          openLabel={tile.openLabel}
        />
      ))}
    </section>
  );
}

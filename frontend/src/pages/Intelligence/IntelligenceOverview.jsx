import { useNavigate } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { formatDuration, formatNumber } from '@/utils/redesign/format';
import IntelligenceKpi from './IntelligenceKpi';
import IntelligenceService from './IntelligenceService';
import {
  ISSUE_GROUPS,
  groupIssuesByKind,
  issueSubjects,
  selectIssueRows,
} from './intelligenceModel';
import { reportingTile } from './reportingTile';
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

function useInstanceSummary(kind, { from, to, vehicle, driver }, enabled) {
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
    { enabled },
  );
  if (loading) return { state: 'loading' };
  if (error || !data || data.held || !data.summary) return { state: 'unknown', why: data?.why };
  // Not measured is not "none": the tile says why instead of showing a number.
  if (data.summary.measured === false) return { state: 'unknown', why: data.summary.why };
  return { state: 'ok', summary: data.summary, truncated: data.truncated };
}

/**
 * The numbers of a driving task. The other tabs show the three fleet numbers
 * instead: never more than three above a view.
 */
const DRIVING_TILES = ['overspeed', 'detours'];

/**
 * IntelligenceOverview — the numbers at the top of the page.
 *
 * Every number is a real signal from the API: what needs the owner, how
 * many trucks are actually sending data and what to keep an eye on. A tile
 * opens the place that explains it.
 *
 * On a driving task the speeding and the off-route driving of the period take
 * their place, in one low row under the breadcrumb: "Needs you" is already the
 * badge on its own section tab.
 */
export default function IntelligenceOverview({
  summary,
  issues,
  summaryLoading = false,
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
  const navigate = useNavigate();
  const overspeed = useInstanceSummary('overspeed', { from, to, vehicle, driver }, compact);
  const detours = useInstanceSummary('detour', { from, to, vehicle, driver }, compact);

  const issueItems = selectIssueRows(issues?.items ?? [], { vehicle, kind });
  const issuesKnown = Boolean(issues && !issues.held && !driver);
  const act = issueItems.filter((issue) => issue?.severity === 'act');
  const watch = issueItems.filter((issue) => issue?.severity === 'watch');
  const pending = issuesLoading
    ? 'Loading…'
    : driver
      ? 'Issue counts are not broken down by driver'
      : 'Issues are not available yet';

  const reporting = reportingTile(summary?.fleet, { vehicle, driver, loading: summaryLoading });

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
      openLabel: issuesKnown
        ? `Needs you: ${issueSubjects(act).size} affected subjects. Open the issues`
        : 'Needs you. Open the issues',
    },
    {
      key: 'reporting',
      label: 'Trucks reporting',
      ...reporting,
      onOpen: () => navigate('/live-tracking?status=offline'),
      openLabel: 'Trucks reporting. Open the trucks that went quiet on the map',
    },
    {
      key: 'watch',
      label: 'To watch',
      value: issuesKnown ? formatNumber(issueSubjects(watch).size) : null,
      tone: issuesKnown && watch.length ? 'watch' : 'info',
      context: issuesKnown ? (watch.length ? groupLine(watch) : 'Nothing to watch') : pending,
      onOpen: () => onOpenTab?.('issues'),
      openLabel: issuesKnown
        ? `To watch: ${issueSubjects(watch).size} affected subjects. Open the issues`
        : 'To watch. Open the issues',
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
      why: overspeedSummary?.why ?? overspeed.why ?? null,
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
        ? [detourKm ? `${detourKm} km extra` : 'Runs that left the usual road', detourCut]
            .filter(Boolean)
            .join(' · ')
        : detours.state === 'loading'
          ? 'Loading…'
          : 'Not available for this period',
      why: detourSummary?.why ?? null,
      onOpen: () => onOpenTab?.('detours'),
      openLabel: 'Detours. Open the detours list',
    },
  ];

  const shown = tiles.filter((tile) => DRIVING_TILES.includes(tile.key) === compact);

  return (
    <section aria-label="This period at a glance" className="intel-overview">
      {compact && breadcrumb.length ? (
        <ol className="intel-task-breadcrumb" aria-label="Where you are">
          {breadcrumb.map((part) => (
            <li key={part}>{part}</li>
          ))}
        </ol>
      ) : null}
      <div className={`intel-kpi-strip${compact ? ' intel-kpi-strip--compact' : ''}`}>
        {shown.map((tile) => (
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
      </div>
    </section>
  );
}

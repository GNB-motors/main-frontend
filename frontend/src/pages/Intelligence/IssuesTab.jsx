import { Fragment, useState } from 'react';
import '../Vehicle360/panels/overview/referenceOverview.css';
import { briefingFromIssues, issueSubject, matchesIssueSearch } from './issuesBriefingModel';
import IssuesBriefing from './IssuesBriefing';
import './issuesCards.css';
import useUrlFilter from '@/hooks/useUrlFilter';
import { ChevronDown, ChevronRight, CircleCheck, Inbox, Search } from 'lucide-react';
import Link from '@/components/redesign/FleetLink';
import ToneBadge from '@/components/redesign/ToneBadge';
import { formatIst } from '@/utils/redesign/format';
import { useApi } from '@/hooks/useApi';
import IntelligenceDataState from './IntelligenceDataState';
import { ActionLink } from './IssueGroup';
import IntelligenceService from './IntelligenceService';
import {
  ISSUE_GROUPS,
  groupIssuesByKind,
  issueCounts,
  issueSubjects,
  issuesWithFilter,
  selectIssueRows,
} from './intelligenceModel';

const sameReg = (a, b) =>
  String(a ?? '')
    .replace(/\s/g, '')
    .toUpperCase() ===
  String(b ?? '')
    .replace(/\s/g, '')
    .toUpperCase();

/** The latest finding across a kind's trucks, for the master row's Last seen. */
function latestSeen(group) {
  return (group.items ?? []).reduce(
    (latest, issue) =>
      issue?.lastSeenAt && (!latest || new Date(issue.lastSeenAt) > new Date(latest))
        ? issue.lastSeenAt
        : latest,
    null,
  );
}

/** Distinct trucks (or accounts) of a kind that need the owner now. */
function needsYouCount(group) {
  return issueSubjects((group.items ?? []).filter((issue) => issue?.severity === 'act')).size;
}

/** One flat row per dated finding: the truck, when it happened, and what. */
function findingRows(group) {
  const out = [];
  (group.items ?? []).forEach((issue) => {
    const { name: subject, reg } = issueSubject(issue);
    const evidence = issue.evidence ?? [];
    if (evidence.length) {
      evidence.forEach((entry, index) =>
        out.push({
          key: `${issue.id ?? subject}-${index}`,
          subject,
          reg,
          when: entry?.at ?? issue.lastSeenAt,
          text: entry?.text ?? issue.detail ?? '—',
          mapTo: entry?.link?.to ?? null,
        }),
      );
    } else {
      out.push({
        key: `${issue.id ?? subject}`,
        subject,
        reg,
        // With no dated reading behind it, the useful date is when it began,
        // not the night it was last checked.
        when: issue.firstSeenAt ?? issue.lastSeenAt,
        since: Boolean(issue.firstSeenAt),
        text: issue.detail ?? issue.advice ?? '—',
        mapTo: null,
      });
    }
  });
  return out;
}

/**
 * KindFindings — the inner table under an open kind row.
 *
 * One flat table: the truck, the time, and the finding. No further row opens;
 * the truck shows once and its dated findings sit under it, with the time
 * linking to the map when there is a position to show.
 */
function KindFindings({ group }) {
  const rows = findingRows(group);
  const step = group.sharedAction ? group.action : null;
  return (
    <div className="intel-kind-detail">
      {group.advice ? (
        <p className="intel-kind-advice">
          <span>What to do</span>
          {group.advice}
        </p>
      ) : null}
      {step ? (
        <div className="intel-kind-action">
          <ActionLink action={step} className="intel-action--primary" />
        </div>
      ) : null}
      <div className="intel-table-wrap">
        <table className="intel-table intel-kind-findings">
          <thead>
            <tr>
              <th>{group.isAccount ? 'Account' : 'Truck'}</th>
              <th className="intel-num">When</th>
              <th>Finding</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const sameTruck = index > 0 && rows[index - 1].subject === row.subject;
              const when = `${row.since ? 'Since ' : ''}${formatIst(row.when, { withDate: true })}`;
              return (
                <tr key={row.key}>
                  <td className="intel-kind-truck">
                    {sameTruck ? (
                      ''
                    ) : row.reg ? (
                      <Link to={`/vehicles/${encodeURIComponent(row.reg)}`} className="intel-link">
                        {row.subject}
                      </Link>
                    ) : (
                      row.subject
                    )}
                  </td>
                  <td className="intel-num intel-when">
                    {row.mapTo ? (
                      <Link
                        to={row.mapTo}
                        className="intel-link"
                        aria-label={`Open on the map: ${when}`}
                      >
                        {when}
                      </Link>
                    ) : (
                      when
                    )}
                  </td>
                  <td className="intel-kind-finding">{row.text}</td>
                </tr>
              );
            })}
            {!rows.length ? (
              <tr>
                <td colSpan={3} className="intel-issue-no-results">
                  No records in this selection.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * IssuesTab — the open problems on the Needs attention tab.
 *
 * The eight issue categories are tabs across the top, not chips buried under
 * the list. Each tab opens a master table with one row per issue kind; a row
 * opens to the inner table of the trucks it covers, each with its own dated
 * findings, evidence and map link. One tone switch (all, needs you, watch)
 * and a search narrow the master table. An empty list is a green line.
 */
export default function IssuesTab({ from, to, vehicle = '', kind = '', read = null }) {
  const [category, setCategory] = useUrlFilter('issueCategory', 'all', [
    'all',
    ...ISSUE_GROUPS.map((group) => group.id),
  ]);
  const [tone, setTone] = useUrlFilter('issueTone', 'all', ['all', 'act', 'watch']);
  const [search, setSearch] = useUrlFilter('issueSearch');
  const [openKinds, setOpenKinds] = useState(() => new Set());

  const ownRead = useApi(
    (signal) =>
      IntelligenceService.getIssues({
        from,
        to,
        signal,
        ...(vehicle ? { vehicle } : {}),
        ...(kind ? { kind } : {}),
      }),
    [from, to, vehicle, kind],
    { enabled: !read },
  );
  const { data, loading, error, refetch } = read || ownRead;

  const held = data?.held ? data.why : null;
  const items = selectIssueRows(data?.items ?? [], { vehicle, kind }).filter(
    (issue) => !vehicle || sameReg(issue.registrationNumber, vehicle),
  );
  const counts = issueCounts(items);

  // One group's kinds narrow the list; the tone switch and the search narrow
  // it further. The master table is then one row per kind of what is left.
  const activeGroup = ISSUE_GROUPS.find((group) => group.id === category) ?? null;
  const byTone = issuesWithFilter(items, tone);
  const byCategory = activeGroup
    ? byTone.filter((issue) => activeGroup.kinds.includes(issue?.kind))
    : byTone;
  const shown = byCategory.filter((issue) => matchesIssueSearch(issue, search));
  const kindGroups = groupIssuesByKind(shown);

  const toggleKind = (kindId) =>
    setOpenKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kindId)) next.delete(kindId);
      else next.add(kindId);
      return next;
    });

  // The count chips mean something only once there is a list: never "All 0"
  // above a list that is still loading, missing or held back.
  const hasList = !loading && !error && !held;
  const categoryTabs = [
    { id: 'all', label: 'All categories', count: counts.all },
    ...ISSUE_GROUPS.filter(
      (group) => (counts.groups[group.id] ?? 0) > 0 || group.id === category,
    ).map((group) => ({ id: group.id, label: group.label, count: counts.groups[group.id] ?? 0 })),
  ];

  return (
    <div className="intel-issues-layout flex flex-col gap-4">
      <header className="intel-issues-heading">
        <h2>Issues</h2>
        <p>
          Problems with trucks, sensors or accounts that are open now. Open a row to see the trucks
          and every dated finding.
        </p>
      </header>
      {hasList ? (
        <IssuesBriefing
          briefing={briefingFromIssues(items)}
          checkedAt={data?.checkedAt}
          onFilter={(value) =>
            value === 'all' || value === 'act' || value === 'watch'
              ? setTone(value)
              : setCategory(value)
          }
        />
      ) : null}

      {hasList && (counts.all > 0 || category !== 'all') ? (
        <div className="intel-issue-tabs" role="tablist" aria-label="Issue categories">
          {categoryTabs.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={category === entry.id}
              className="intel-issue-tab"
              onClick={() => setCategory(entry.id)}
            >
              {entry.label}
              <span className="intel-issue-tab-count tabular-nums">{entry.count}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="intel-issues-toolbar">
        {hasList && (counts.all > 0 || tone !== 'all') ? (
          <div className="intel-tone-switch" role="group" aria-label="Filter the issues">
            {[
              ['all', 'All', counts.all],
              ['act', 'Needs you', counts.act],
              ['watch', 'Watch', counts.watch],
            ].map(([id, label, count]) => (
              <button
                key={id}
                type="button"
                aria-pressed={tone === id}
                onClick={() => setTone(id)}
                className="intel-tone-btn"
              >
                {label}
                <span className="tabular-nums">{count}</span>
              </button>
            ))}
          </div>
        ) : null}

        {hasList ? (
          <div className="intel-issues-search-row">
            <label className="intel-issue-search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search vehicle or anything…"
                aria-label="Search all issues"
              />
            </label>
          </div>
        ) : null}
      </div>

      <IntelligenceDataState
        loading={loading}
        error={error}
        held={held}
        isEmpty={kindGroups.length === 0}
        emptyMessage={
          search.trim()
            ? `No issues match “${search}”.`
            : tone === 'all' && category === 'all'
              ? 'No open issues returned for this selection. This does not confirm that every truck is reporting.'
              : 'Nothing in this group for this period.'
        }
        emptyTone={tone === 'all' && category === 'all' ? 'good' : 'info'}
        emptyIcon={tone === 'all' && category === 'all' ? CircleCheck : Inbox}
        what="The issues list"
        onRetry={refetch}
      >
        <div className="intel-table-wrap intel-issue-master-wrap">
          <table className="intel-table intel-issue-master">
            <thead>
              <tr>
                <th className="intel-col-chevron">
                  <span className="sr-only">Open</span>
                </th>
                <th>Issue</th>
                <th className="intel-num">Affected</th>
                <th className="intel-num">Needs you</th>
                <th className="intel-num">Last seen</th>
              </tr>
            </thead>
            <tbody>
              {kindGroups.map((group) => {
                const open = openKinds.has(group.kind);
                const needsYou = needsYouCount(group);
                return (
                  <Fragment key={group.kind}>
                    <tr
                      className={`intel-row${open ? ' intel-row--open' : ''}`}
                      data-tone={group.severity}
                      onClick={() => toggleKind(group.kind)}
                    >
                      <td className="intel-col-chevron">
                        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </td>
                      <td className="intel-subject">
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-label={`${group.label}: ${open ? 'hide' : 'show'} trucks`}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggleKind(group.kind);
                          }}
                        >
                          <ToneBadge tone={group.severity} />
                          <span className="intel-issue-master-label">{group.label}</span>
                        </button>
                      </td>
                      <td className="intel-num">{group.countLabel}</td>
                      <td className="intel-num">{needsYou || '—'}</td>
                      <td className="intel-num intel-when">
                        {formatIst(latestSeen(group), { withDate: true })}
                      </td>
                    </tr>
                    {open ? (
                      <tr className="intel-row-detail" aria-label={`${group.label} findings`}>
                        <td colSpan={5}>
                          <KindFindings group={group} />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </IntelligenceDataState>
    </div>
  );
}

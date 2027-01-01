import { groupIssuesByKind, isAccountIssue, issueSubjects } from './intelligenceModel';

/** What a finding is about: an account by its name, a truck by its plate. */
export function issueSubject(issue) {
  if (isAccountIssue(issue) && issue.accountName) return { name: issue.accountName, reg: null };
  const reg = issue?.registrationNumber || null;
  return { name: reg || issue?.accountName || issue?.title || '—', reg };
}

/**
 * The issues that need the owner now, one line each: who, what, since when and
 * the one next step. An account comes first, then the longest-running problem.
 */
export function needsNowRows(items = []) {
  return groupIssuesByKind(items.filter((issue) => issue?.severity === 'act')).flatMap((group) =>
    group.rows.map((issue) => ({
      key: `${group.kind}:${issue.key}`,
      ...issueSubject(issue),
      label: group.label,
      since: issue.firstSeenAt ?? null,
      action: issue.action ?? null,
    })),
  );
}

export function briefingFromIssues(items = []) {
  return {
    needsNow: needsNowRows(items),
    needsYou: issueSubjects(items.filter((issue) => issue.severity === 'act')).size,
    watch: issueSubjects(items.filter((issue) => issue.severity === 'watch')).size,
    vehicles: new Set(
      items
        .filter((issue) => !isAccountIssue(issue))
        .map((issue) => issue.registrationNumber?.replace(/\s/g, '').toUpperCase())
        .filter(Boolean),
    ).size,
  };
}

export function matchesIssueSearch(issue, query) {
  const text = [
    issue.registrationNumber,
    issue.accountName,
    issue.title,
    issue.detail,
    issue.advice,
    issue.kind,
    ...(issue.evidence || []).map((entry) => entry.text),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

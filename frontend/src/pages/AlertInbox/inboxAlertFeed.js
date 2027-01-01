/**
 * The short form of an item: what happened last, what to do, how often. A
 * backend from before these fields sends none of it; then the first source's
 * text is what happened and nothing is counted.
 */
function shortForm(item) {
  return {
    what: item.latest?.text || item.sources?.find((source) => source.detail)?.detail || null,
    todo: item.todo || null,
    caseId: item.latest?.caseId || null,
    reportCount: Number.isFinite(item.reportCount) ? item.reportCount : null,
    since: item.since || null,
    lastAt: item.lastAt || null,
    earlier: Array.isArray(item.earlier) ? item.earlier.filter((line) => line?.text) : [],
  };
}

/** Preserve one grouped inbox item as one tracking/digest alert. */
export function inboxAlertFeed(data, params = {}) {
  const records = (data.items || [])
    .map((item) => ({
      id: item.id,
      type: item.sources?.[0]?.code || item.condition,
      title: item.label,
      severity: { critical: 'CRITICAL', caution: 'WARNING', info: 'INFO' }[item.severity] || null,
      vehicleNumber:
        item.subjectKey && item.subjectKey !== 'ORG' && !item.subjectKey.includes(':')
          ? item.subjectKey
          : null,
      ...shortForm(item),
      message:
        item.sources
          ?.map((source) => source.detail)
          .filter(Boolean)
          .join('\n') || item.wants,
      at: item.lastSeenAt,
      acknowledged: item.status === 'ACKNOWLEDGED',
      sources: item.sources,
      billCheck: item.sources?.find((source) => source.billCheck)?.billCheck || null,
      resolutionNote:
        item.sources
          ?.map((source) => source.resolutionNote)
          .filter(Boolean)
          .join('\n') || null,
    }))
    .filter(
      (row) =>
        (params.acknowledged == null || row.acknowledged === params.acknowledged) &&
        (!params.vehicle || row.vehicleNumber === params.vehicle) &&
        (!params.from || Date.parse(row.at) >= Date.parse(params.from)) &&
        (!params.to || Date.parse(row.at) <= Date.parse(params.to)) &&
        (!params.type || row.type === params.type),
    );
  return {
    records: params.limit ? records.slice(0, params.limit) : records,
    total: records.length,
    meta: {
      counts: {
        critical: records.filter((r) => !r.acknowledged && r.severity === 'CRITICAL').length,
        warning: records.filter((r) => !r.acknowledged && r.severity === 'WARNING').length,
      },
    },
  };
}

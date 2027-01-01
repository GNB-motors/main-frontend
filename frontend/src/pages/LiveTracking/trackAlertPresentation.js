import { titleOf, severityOf, formatIST } from '../OwnerAlerts/ownerAlertsModel';
import { formatIst, formatIstDate } from '../../utils/redesign/format';
import { alertTime } from './trackAlertsModel';

/** The explanation uses the alert record; a motion status never invents its cause. */
export function trackAlertView(alert) {
  const severity = severityOf(alert);
  const rawTitle = alert.title || titleOf(alert.type, severity) || 'Alert to review';
  const title = rawTitle.includes('_')
    ? rawTitle
        .toLowerCase()
        .replace(/_/g, ' ')
        .replace(/^./, (letter) => letter.toUpperCase())
    : rawTitle;
  const time = alertTime(alert);
  return {
    title,
    severity,
    message:
      typeof alert.message === 'string' && alert.message.trim()
        ? alert.message.trim()
        : 'No further details were provided for this alert.',
    at: time == null ? null : new Date(time).toISOString(),
    timeLabel: time == null ? 'Time not recorded' : formatIST(new Date(time).toISOString()),
  };
}

/** "21 reports since 8 Dec", or null when it was reported once. */
export function reportsLabel({ reportCount, since } = {}) {
  if (!Number.isFinite(reportCount) || reportCount < 2) return null;
  return `${reportCount} reports${since ? ` since ${formatIstDate(since)}` : ''}`;
}

/** One alert as the box shows it: a title, what happened, what to do, when. */
export function alertBoxView(alert) {
  const view = trackAlertView(alert);
  const at = alert.lastAt || view.at;
  const earlier = (alert.earlier || []).map((line, index) => ({
    // One alert can hold two reports of the same minute.
    key: `${line.at || 'unknown'}:${line.caseId || index}`,
    when: line.at ? formatIst(line.at) : 'Time not recorded',
    text: line.text,
  }));
  return {
    id: alert.id || alert._id,
    title: view.title,
    severity: view.severity,
    what: alert.what || view.message,
    todo: alert.todo || null,
    at,
    when: at ? formatIst(at) : 'Time not recorded',
    reports: reportsLabel(alert),
    earlier,
    // Reports that were counted but are no longer sent one by one.
    notListed: Math.max(0, (alert.reportCount || 1) - 1 - earlier.length),
  };
}

/** Keep the truck context when opening the unified alert queue. */
export function truckOwnerAlertsLink(plate) {
  const params = new URLSearchParams({
    inboxSearch: String(plate || '').trim(),
    inboxStatus: 'OPEN',
  });
  return `/alert-inbox?${params}`;
}

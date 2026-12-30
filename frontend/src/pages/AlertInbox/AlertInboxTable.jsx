import {
  Bell,
  Check,
  FileText,
  Fuel,
  RadioTower,
  Route,
  ShieldAlert,
  Timer,
  Users,
  Wrench,
} from 'lucide-react';
import DataTable from '../../components/ui/DataTable';
import { Button } from '../../components/ui/button';
import { formatDateTimeIST } from '../../utils/dateUtils';
import { alertTypeMeta } from './alertTypes';
import { SOURCE_LABELS, sinceLabel, subjectTitle } from './inboxModel';

const TYPE_ICON = {
  fuel: Fuel,
  idling: Timer,
  safety: ShieldAlert,
  trips: Route,
  papers: FileText,
  upkeep: Wrench,
  data: RadioTower,
  team: Users,
  other: Bell,
};

export default function AlertInboxTable({
  items,
  total,
  pending,
  toolbarTarget = null,
  onSelect,
  onReview,
}) {
  const columns = [
    {
      key: 'subject',
      label: 'Vehicle / subject',
      width: 170,
      render: (item) => (
        <button
          type="button"
          className="ai-table-subject"
          aria-label={`View details for ${subjectTitle(item.subjectLabel)}: ${item.label}`}
          onClick={(event) => {
            event.stopPropagation();
            onSelect(item);
          }}
        >
          {subjectTitle(item.subjectLabel)}
        </button>
      ),
    },
    {
      key: 'issue',
      label: 'Issue and next step',
      render: (item) => {
        const meta = alertTypeMeta(item);
        const TopicIcon = TYPE_ICON[meta.key] || Bell;
        const sourceText = [
          ...new Set(
            (item.sources || []).map((source) => SOURCE_LABELS[source.source] || 'Other source'),
          ),
        ].join(' · ');
        return (
          <div className="ai-table-issue">
            <strong>{item.label}</strong>
            <p>{item.wants || 'Check the reports below and confirm with your team.'}</p>
            <div className="ai-table-meta-line">
              <span className={`ai-topic-pill ai-topic-pill--${meta.key}`}>
                <TopicIcon size={11} aria-hidden="true" />
                {meta.label}
              </span>
              {sourceText ? <span className="ai-table-sources">{sourceText}</span> : null}
            </div>
          </div>
        );
      },
    },
    {
      key: 'priority',
      label: 'Priority',
      width: 125,
      render: (item) => (
        <span className={`ai-priority ai-priority--${item.severity}`}>
          {item.severity === 'critical'
            ? 'Critical'
            : item.severity === 'caution'
              ? 'Needs review'
              : 'Info'}
        </span>
      ),
    },
    {
      key: 'reported',
      label: 'Last reported',
      width: 140,
      render: (item) => (
        <div
          className="ai-table-time"
          title={item.lastSeenAt ? formatDateTimeIST(item.lastSeenAt) : undefined}
        >
          <span>{sinceLabel(item.lastSeenAt)}</span>
          {item.lastSeenAt ? <small>{formatDateTimeIST(item.lastSeenAt)}</small> : null}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Review',
      width: 170,
      render: (item) => (
        <div className="ai-table-actions">
          {item.status === 'OPEN' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="ai-mark-reviewed"
              title="Use after checking this alert. Moves it to Reviewed without resolving the issue."
              disabled={pending.has(item.id)}
              onClick={(event) => {
                event.stopPropagation();
                onReview(item.id);
              }}
            >
              <Check size={14} aria-hidden="true" />
              {pending.has(item.id) ? 'Saving…' : 'Mark as reviewed'}
            </Button>
          ) : (
            <span className="ai-table-reviewed">
              <Check size={14} aria-hidden="true" />
              Reviewed
            </span>
          )}
        </div>
      ),
    },
  ];
  return (
    <DataTable
      className="ai-table"
      columns={columns}
      rows={items}
      rowKey={(item) => item.id}
      total={total}
      showing={items.length}
      toolbarTarget={toolbarTarget}
      rowClassName={(item) => (item.status === 'ACKNOWLEDGED' ? 'ai-table-row--reviewed' : '')}
      onRowClick={onSelect}
      toolbarLead={
        <span className="ai-table-hint">Click an issue to view its reports and next step</span>
      }
    />
  );
}

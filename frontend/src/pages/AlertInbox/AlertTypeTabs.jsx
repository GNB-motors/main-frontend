import {
  Bell,
  FileText,
  Fuel,
  RadioTower,
  Route,
  ShieldAlert,
  Timer,
  Users,
  Wrench,
} from 'lucide-react';
import AlertInboxTable from './AlertInboxTable';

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

/**
 * The queue as one tab per alert type — "Fuel 243 | GPS and data links 9 |
 * Safety and driving 92" — so every type waiting is visible at a glance;
 * the open tab's alerts are listed under it.
 */
export default function AlertTypeTabs({ groups, active, onChange, pending, onSelect, onReview }) {
  const current = groups.find((group) => group.key === active) || groups[0];
  if (!current) return null;
  const panelId = `ait-panel-${current.key}`;
  return (
    <div className="ait">
      <div className="ait-tabs" role="tablist" aria-label="Alert types">
        {groups.map((group) => {
          const Icon = TYPE_ICON[group.key] || Bell;
          const selected = group.key === current.key;
          return (
            <button
              key={group.key}
              type="button"
              role="tab"
              id={`ait-tab-${group.key}`}
              aria-selected={selected}
              aria-controls={selected ? panelId : undefined}
              onClick={() => onChange(group.key)}
            >
              <span className={`ait-icon ait-icon--${group.key}`} aria-hidden="true">
                <Icon size={14} />
              </span>
              {group.label}
              <span className="ait-count">{group.items.length}</span>
              {group.critical ? (
                <span className="ait-critical" title={`${group.critical} critical`}>
                  {group.critical} critical
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div id={panelId} role="tabpanel" aria-labelledby={`ait-tab-${current.key}`}>
        <AlertInboxTable
          items={current.items}
          total={current.items.length}
          pending={pending}
          onSelect={onSelect}
          onReview={onReview}
        />
      </div>
    </div>
  );
}

import { useState } from 'react';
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
 * The queue as one section per alert type, always open. Each section has its
 * own tabs, one per alert kind with its count, so the owner sees at a glance
 * every kind of alert waiting, and opens one kind with a click.
 */
export default function AlertInboxGroups({ groups, pending, onSelect, onReview }) {
  // The chosen kind per type; '' (or a kind no longer present) shows all.
  const [picked, setPicked] = useState({});
  return (
    <div className="aig">
      {groups.map((group) => {
        const Icon = TYPE_ICON[group.key] || Bell;
        const kind = group.kinds.some((k) => k.key === picked[group.key]) ? picked[group.key] : '';
        const rows = kind
          ? group.items.filter((i) => (i.condition || i.label) === kind)
          : group.items;
        const choose = (key) => setPicked((current) => ({ ...current, [group.key]: key }));
        return (
          <section key={group.key} className="aig-group" aria-label={group.label}>
            <header className="aig-head">
              <span className={`aig-icon aig-icon--${group.key}`} aria-hidden="true">
                <Icon size={16} />
              </span>
              <h3 className="aig-title">{group.label}</h3>
              <span className="aig-count">{group.items.length}</span>
              {group.critical ? (
                <span className="aig-critical">{group.critical} critical</span>
              ) : null}
            </header>
            <div className="aig-tabs" role="tablist" aria-label={`${group.label} alert kinds`}>
              {[
                { key: '', label: 'All', count: group.items.length, critical: 0 },
                ...group.kinds,
              ].map((k) => (
                <button
                  key={k.key || 'all'}
                  type="button"
                  role="tab"
                  aria-selected={kind === k.key}
                  onClick={() => choose(k.key)}
                >
                  {k.label}
                  <span className={k.critical ? 'is-bad' : undefined}>{k.count}</span>
                </button>
              ))}
            </div>
            <AlertInboxTable
              items={rows}
              total={rows.length}
              pending={pending}
              onSelect={onSelect}
              onReview={onReview}
            />
          </section>
        );
      })}
    </div>
  );
}

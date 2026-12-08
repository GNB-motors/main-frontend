import { useState } from 'react';
import {
  Bell,
  ChevronDown,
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
 * The queue as one section per alert type, so the owner sees what kinds of
 * alerts are waiting before reading a row. Every section starts open; each
 * header folds its own section (gnb-ui-design §6.15).
 */
export default function AlertInboxGroups({ groups, pending, onSelect, onReview }) {
  const [closed, setClosed] = useState(() => new Set());
  const toggle = (key) =>
    setClosed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  return (
    <div className="aig">
      {groups.map((group) => {
        const Icon = TYPE_ICON[group.key] || Bell;
        const open = !closed.has(group.key);
        const bodyId = `aig-body-${group.key}`;
        return (
          <section key={group.key} className="aig-group" aria-label={group.label}>
            <button
              type="button"
              className="aig-head"
              aria-expanded={open}
              aria-controls={bodyId}
              onClick={() => toggle(group.key)}
            >
              <span className={`aig-icon aig-icon--${group.key}`} aria-hidden="true">
                <Icon size={16} />
              </span>
              <span className="aig-title">{group.label}</span>
              <span className="aig-count">{group.items.length}</span>
              {group.critical ? (
                <span className="aig-critical">{group.critical} critical</span>
              ) : null}
              <span className="aig-toggle">
                {open ? 'Hide' : `Show ${group.items.length}`}
                <ChevronDown size={14} aria-hidden="true" />
              </span>
            </button>
            <div id={bodyId} hidden={!open}>
              <AlertInboxTable
                items={group.items}
                total={group.items.length}
                pending={pending}
                onSelect={onSelect}
                onReview={onReview}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}

import {
  Bell,
  FileText,
  Fuel,
  Layers,
  RadioTower,
  Route,
  ShieldAlert,
  Timer,
  Users,
  Wrench,
} from 'lucide-react';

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
 * Horizontal alert-type tabs across the top of the queue panel ("All alerts",
 * "Fuel 243", "Safety and driving 92", ...), with a unified Priority filter
 * and table rendered underneath.
 */
export default function AlertTypeTabs({ groups, total, active, onChange, children }) {
  const tabs = [
    {
      key: '',
      label: 'All alerts',
      count: total,
      isAll: true,
    },
    ...groups.map((group) => ({
      key: group.key,
      label: group.label,
      count: group.items.length,
      isAll: false,
    })),
  ];

  const currentKey = tabs.some((t) => t.key === active) ? active : '';
  const panelId = `ait-panel-${currentKey || 'all'}`;

  return (
    <div className="ait">
      <div className="ait-tabs" role="tablist" aria-label="Alert types">
        {tabs.map((tab) => {
          const Icon = tab.isAll ? Layers : TYPE_ICON[tab.key] || Bell;
          const selected = tab.key === currentKey;
          return (
            <button
              key={tab.key || 'all'}
              type="button"
              role="tab"
              id={`ait-tab-${tab.key || 'all'}`}
              aria-selected={selected}
              aria-controls={selected ? panelId : undefined}
              onClick={() => onChange(tab.key)}
            >
              <span
                className={`ait-icon ${tab.isAll ? 'ait-icon--all' : `ait-icon--${tab.key}`}`}
                aria-hidden="true"
              >
                <Icon size={14} />
              </span>
              {tab.label}
              <span className="ait-count">{tab.count}</span>
            </button>
          );
        })}
      </div>
      <div id={panelId} role="tabpanel" aria-labelledby={`ait-tab-${currentKey || 'all'}`}>
        {children}
      </div>
    </div>
  );
}

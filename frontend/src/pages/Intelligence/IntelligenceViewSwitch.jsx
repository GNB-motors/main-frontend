import { tabById, viewLabel, visibleViews } from './intelligenceTabs';

/** The views of the open section, as one row of buttons; nothing when there is only one. */
export default function IntelligenceViewSwitch({ section, active, views, onOpen }) {
  const ids = visibleViews(section, active, views);
  if (ids.length < 2) return null;
  return (
    <div
      className="intel-assessment-view-switch"
      role="tablist"
      aria-label={`${section.label} views`}
    >
      {ids.map((id) => {
        const { icon: Icon } = tabById(id);
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === active}
            onClick={() => onOpen(id)}
          >
            <Icon size={16} aria-hidden="true" />
            {viewLabel(id, views)}
          </button>
        );
      })}
    </div>
  );
}

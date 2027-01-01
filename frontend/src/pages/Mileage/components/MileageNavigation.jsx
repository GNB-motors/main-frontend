import { useEffect, useRef } from 'react';
import { TABS, VIEW_ICONS } from '../mileageViews';

function handleSectionKeyDown(event) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
  const current = tabs.indexOf(event.target.closest('[role="tab"]'));
  if (current < 0) return;
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? tabs.length - 1
        : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  event.preventDefault();
  tabs[next].focus();
  tabs[next].click();
}

/** The hub's two sections and the views of the open one. */
export default function MileageNavigation({ tabs, activeTab, views, view, onOpenView }) {
  const subviewsRef = useRef(null);
  // On a narrow screen the open view is scrolled into sight.
  useEffect(() => {
    const container = subviewsRef.current;
    const selected = container?.querySelector('[aria-pressed="true"]');
    if (!selected) return;
    const bounds = container.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.left < bounds.left) container.scrollLeft -= bounds.left - item.left;
    else if (item.right > bounds.right) container.scrollLeft += item.right - bounds.right;
  }, [activeTab, view]);

  return (
    <div className="mhub-navigation" aria-label="Mileage navigation">
      <div
        className="mhub-tabs"
        role="tablist"
        aria-label="Section"
        aria-orientation="horizontal"
        tabIndex={-1}
        onKeyDown={handleSectionKeyDown}
      >
        {TABS.filter((tab) => tabs[tab.key]).map(({ key, label, icon }) => {
          const Icon = icon;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              tabIndex={activeTab === key ? 0 : -1}
              className="mhub-tab"
              aria-controls="mhub-workspace"
              id={`mhub-tab-${key}`}
              onClick={() => onOpenView(key, null, { search: null })}
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
      <div
        className="mhub-subviews"
        ref={subviewsRef}
        role="group"
        aria-label={`${activeTab === 'live' ? 'Fills' : 'Mileage'} views`}
      >
        {views.map((option) => {
          const Icon = VIEW_ICONS[option.key];
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={view === option.key}
              onClick={() =>
                onOpenView(activeTab, activeTab === 'live' ? null : option.key, {
                  subtab: activeTab === 'live' ? option.key : null,
                  search: null,
                })
              }
            >
              <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

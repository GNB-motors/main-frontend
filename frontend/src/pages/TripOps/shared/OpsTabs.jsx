import './tripOps.css';

/** Tabs on the grey app canvas: a white bar, the open tab tinted (skill §5). */
export default function OpsTabs({ tabs, active, onChange, label }) {
  return (
    <div className="tops-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          className="tops-tab"
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          {tab.count != null ? <span>{tab.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

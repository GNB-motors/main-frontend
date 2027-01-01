/** The page's two lists: every truck, and the trucks that are not sending. */
export default function CoverageTabs({ tabs, activeTab, setActiveTab }) {
  return (
    <div className="flex items-center gap-2 border-b border-slate-200" role="tablist">
      {tabs.map(({ key, label, count }) => {
        const active = key === activeTab;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            className={`flex items-center gap-2 pb-3 px-3 text-sm font-semibold border-b-2 transition-colors ${
              active
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
            onClick={() => setActiveTab(key)}
          >
            <span>{label}</span>
            {count == null ? null : (
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                  active ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

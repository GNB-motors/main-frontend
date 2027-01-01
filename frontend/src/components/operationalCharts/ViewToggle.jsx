import { ChartNoAxesCombined, Table2 } from 'lucide-react';
import './operationalCharts.css';

export default function ViewToggle({ mode, onChange }) {
  return (
    <div className="operational-view-switch" role="group" aria-label="Display mode">
      <button
        type="button"
        title="Table View"
        aria-pressed={mode === 'table'}
        onClick={() => onChange('table')}
      >
        <Table2 size={15} aria-hidden="true" />
        <span className="operational-view-label">Table View</span>
      </button>
      <button
        type="button"
        title="Chart View"
        aria-pressed={mode === 'chart'}
        onClick={() => onChange('chart')}
      >
        <ChartNoAxesCombined size={15} aria-hidden="true" />
        <span className="operational-view-label">Chart View</span>
      </button>
    </div>
  );
}

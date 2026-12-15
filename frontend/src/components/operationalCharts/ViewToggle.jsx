import { ChartNoAxesCombined, Table2 } from 'lucide-react';
import './operationalCharts.css';

export default function ViewToggle({ mode, onChange }) {
  return (
    <div className="operational-view-switch" role="group" aria-label="Display mode">
      <button type="button" aria-pressed={mode === 'table'} onClick={() => onChange('table')}>
        <Table2 size={15} aria-hidden="true" /> Table View
      </button>
      <button type="button" aria-pressed={mode === 'chart'} onClick={() => onChange('chart')}>
        <ChartNoAxesCombined size={15} aria-hidden="true" /> Chart View
      </button>
    </div>
  );
}

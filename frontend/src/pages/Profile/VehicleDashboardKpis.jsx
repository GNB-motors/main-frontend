import { AlertTriangle, CheckCircle2, Clock, Truck } from 'lucide-react';
import { StatCard } from './vehicleDashboardCells';

/** Documents across the fleet. The chips count vehicles, so these say "documents". */
export default function VehicleDashboardKpis({ kpis, docFilter, setDocFilter }) {
  const filterBy = (value) => ({
    onClick: () => setDocFilter(value),
    pressed: docFilter === value,
  });
  return (
    <div className="v-dash-stats">
      <StatCard
        title="Vehicles"
        value={kpis.total}
        subtext={`${kpis.ok} OK · ${kpis.totalDocSlots} documents to keep`}
        accent="#3b82f6"
        icon={<Truck size={20} />}
        {...filterBy('ALL')}
      />
      <StatCard
        title="Expired"
        value={kpis.expired}
        subtext={kpis.expired === 1 ? 'document' : 'documents'}
        accent="#dc2626"
        icon={<AlertTriangle size={20} />}
        {...filterBy('EXPIRED_ANY')}
      />
      <StatCard
        title="Expiring in 30 days"
        value={kpis.critical + kpis.warning}
        subtext={`documents · ${kpis.critical} in under 15 days`}
        accent="#f59e0b"
        icon={<Clock size={20} />}
        {...filterBy('EXPIRING_SOON')}
      />
      <StatCard
        title="Valid"
        value={kpis.healthy}
        subtext={`documents · ${kpis.missing} missing · ${kpis.pending} to check`}
        accent="#16a34a"
        icon={<CheckCircle2 size={20} />}
      />
    </div>
  );
}

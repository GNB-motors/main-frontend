import { BadgeCheck, Plus } from 'lucide-react';
import DataTable from '../../components/ui/DataTable';
import { Button } from '../../components/ui/button';
import { formatLitres } from '../../utils/formatters';
import { isDefVerified, signedLitres } from './defLedgerFormat';
import DataFreshness from './DataFreshness';
import DosingBadge from './DosingBadge';
import StatusBadge from './StatusBadge';

export default function DefLedgerTable({
  rows,
  loading,
  loadFailed,
  total,
  pagination,
  filters,
  onOpenVehicle,
  onLog,
}) {
  const columns = [
    {
      key: 'registrationNumber',
      label: 'Vehicle',
      render: (vehicle) => (
        <button
          type="button"
          className="font-mono font-semibold text-[var(--ds-ink)] hover:underline"
          onClick={(event) => {
            event.stopPropagation();
            onOpenVehicle(vehicle);
          }}
        >
          {vehicle.registrationNumber}
        </button>
      ),
    },
    {
      key: 'freshness',
      label: 'Data freshness',
      render: (vehicle) => <DataFreshness vehicle={vehicle} />,
    },
    {
      key: 'claimedAdblueL',
      label: 'AdBlue logged',
      align: 'right',
      render: (vehicle) =>
        vehicle.claimsTracked ? (
          <div className="flex flex-col items-end gap-1">
            <span className="font-mono tabular-nums">{formatLitres(vehicle.claimedAdblueL)}</span>
            {isDefVerified(vehicle) ? (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                <BadgeCheck size={12} /> Verified
              </span>
            ) : null}
          </div>
        ) : (
          <span className="text-[var(--ds-ink3)]">Not logged</span>
        ),
    },
    {
      key: 'telemetryDefL',
      label: 'DEF burned',
      align: 'right',
      render: (vehicle) => (
        <span className="font-mono tabular-nums">{formatLitres(vehicle.telemetryDefL)}</span>
      ),
    },
    {
      key: 'sensorFillL',
      label: 'Sensor fills',
      align: 'right',
      render: (vehicle) => (
        <span className="font-mono tabular-nums">{formatLitres(vehicle.sensorFillL)}</span>
      ),
    },
    {
      key: 'expectedBalanceL',
      label: 'Balance',
      align: 'right',
      render: (vehicle) => (
        <span
          className={`font-mono tabular-nums ${vehicle.claimsTracked && vehicle.expectedBalanceL < 0 ? 'text-rose-600' : ''}`}
        >
          {vehicle.claimsTracked ? signedLitres(vehicle.expectedBalanceL) : '—'}
        </span>
      ),
    },
    {
      key: 'dosingRatioPct',
      label: 'DEF % of diesel',
      align: 'center',
      render: (vehicle) => <DosingBadge vehicle={vehicle} />,
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (vehicle) => <StatusBadge status={vehicle.status} />,
    },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (vehicle) => (
        <Button
          size="sm"
          aria-label={`Log AdBlue for ${vehicle.registrationNumber}`}
          onClick={(event) => {
            event.stopPropagation();
            onLog(vehicle.vehicleId);
          }}
        >
          <Plus size={14} /> Log
        </Button>
      ),
    },
  ];
  return (
    <DataTable
      className="def-ledger-table"
      columns={columns}
      rows={rows}
      rowKey={(vehicle) => vehicle.vehicleId || vehicle.registrationNumber}
      loading={loading}
      total={total}
      onRowClick={onOpenVehicle}
      toolbarExtra={filters}
      emptyTitle={
        loadFailed ? 'The vehicle list could not be loaded. Try again above.' : 'No vehicles found'
      }
      pagination={pagination}
    />
  );
}

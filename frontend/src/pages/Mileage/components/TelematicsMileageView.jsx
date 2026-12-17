import { useState } from 'react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import EnterprisePagination from '@/components/ui/EnterprisePagination';
import { useApi } from '@/hooks/useApi';
import { DASH, formatKm, formatL } from '@/utils/redesign/format';
import { MileageApi } from '../mileageApi';
import { canonicalManufacturer } from '../../Profile/vehicleManufacturerOptions';

const pageSize = 10;
const mileage = (value) => (Number.isFinite(value) ? `${value.toFixed(2)} km/L` : DASH);

const columns = [
  { key: 'registration', label: 'Truck' },
  {
    key: 'km',
    label: 'Measured distance',
    align: 'right',
    render: ({ usage }) => formatKm(usage?.km),
  },
  {
    key: 'litres',
    label: 'Diesel burned',
    align: 'right',
    render: ({ usage }) => formatL(usage?.litres, { digits: 1 }),
  },
  { key: 'kmPerL', label: 'km/L', align: 'right', render: ({ usage }) => mileage(usage?.kmPerL) },
  {
    key: 'coverage',
    label: 'Telemetry coverage',
    render: ({ usage, failed }) => {
      if (failed) return 'Could not load readings';
      if (!usage) return 'No paired readings in these dates';
      if (usage.source === 'paired') return 'Paired distance and fuel readings';
      return (
        <span>
          Digest fuel · {usage.measuredDays} of {usage.days} days
          <span className="mhub-sub">
            {usage.partial ? 'Partial fuel coverage · ' : ''}No paired distance
          </span>
        </span>
      );
    },
  },
];

export default function TelematicsMileageView({
  range,
  vehicles,
  fleetLoading,
  fleetError,
  onRetryFleet,
  branchId,
  searchQuery = '',
}) {
  const needle = searchQuery.trim().toUpperCase();
  const registrations = [
    ...new Set(
      vehicles
        .filter(
          (vehicle) =>
            !range.manufacturer ||
            canonicalManufacturer(vehicle.manufacturer) === range.manufacturer,
        )
        .map((vehicle) => vehicle.registrationNumber)
        .filter((plate) => plate && plate.toUpperCase().includes(needle)),
    ),
  ].sort();
  const [page, setPage] = useState(1);
  const scope = JSON.stringify([range.from, range.to, range.manufacturer, needle, branchId]);
  const [currentScope, setCurrentScope] = useState(scope);
  if (currentScope !== scope) {
    setCurrentScope(scope);
    setPage(1);
  }
  const totalPages = Math.max(1, Math.ceil(registrations.length / pageSize));
  const activePage = Math.min(page, totalPages);
  const activeRows = registrations.slice((activePage - 1) * pageSize, activePage * pageSize);
  const query = JSON.stringify([scope, activeRows]);
  const readings = useApi(
    (signal) =>
      Promise.all(
        activeRows.map(async (registration) => {
          try {
            const usage = await MileageApi.telematicsUsage(registration, range, signal);
            return { registration, usage };
          } catch (error) {
            if (signal.aborted) throw error;
            return { registration, failed: true };
          }
        }),
      ),
    [query],
    { enabled: activeRows.length > 0 && !fleetError, scopeKey: query },
  );
  const rows = activeRows.length ? readings.data || [] : [];
  const failed = rows.some((row) => row.failed);
  return (
    <>
      <p className="mhub-note">
        Measured distance and engine-burned diesel for the selected IST dates.
      </p>
      {failed && (
        <div className="mhub-status-row" role="status">
          <span className="mhub-note">Some readings could not be loaded.</span>
          <button type="button" className="pshell-btn" onClick={readings.refetch}>
            Retry readings
          </button>
        </div>
      )}
      <OperationalTable
        pagedChart
        charts={() => [
          {
            title: 'Telematics mileage by truck',
            unit: 'km/L',
            note: 'Measured mileage for trucks on the current page.',
            points: rows.map(({ registration, usage }) => ({
              label: registration,
              value: usage?.kmPerL,
              details: [
                ['Measured distance', usage?.km, 'km'],
                ['Diesel burned', usage?.litres, 'L'],
              ],
            })),
          },
        ]}
        columns={columns}
        rows={rows}
        rowKey={(row) => row.registration}
        loading={fleetLoading || (activeRows.length > 0 && readings.loading && !readings.data)}
        error={fleetError}
        onRetry={onRetryFleet}
        emptyTitle="No trucks match these filters"
        pagination={
          <EnterprisePagination
            page={activePage}
            pageSize={pageSize}
            totalPages={totalPages}
            totalItems={registrations.length}
            onPageChange={setPage}
          />
        }
      />
    </>
  );
}

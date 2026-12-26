import { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { formatDuration, formatPct } from '@/utils/redesign/format';
import IntelligenceService from './IntelligenceService';
import IntelligenceDataState from './IntelligenceDataState';
import IntelCard from './IntelCard';
import InstancesTab from './InstancesTab';
import DataTable from '../../components/ui/DataTable';

/**
 * Why trucks are missing. A cruise share needs a gear number, and most providers
 * send none, so an empty list does not mean the trucks did not drive.
 */
function cruiseCoverageText(coverage, vehicle) {
  const withData = coverage?.trucksWithEngineData ?? 0;
  const withGear = coverage?.trucksSendingGear ?? 0;
  if (!withData) return null;
  if (!withGear)
    return vehicle
      ? `${vehicle} sends engine readings but no gear number, so its cruise share cannot be worked out.`
      : 'The GPS provider sends engine readings but no gear number, so a cruise share cannot be worked out for these trucks.';
  if (withGear === withData) return null;
  return `${withGear} of ${withData} trucks with engine readings send a gear number. The others cannot be judged.`;
}

function CruiseShare({ from, to, vehicle }) {
  const { data, loading, error, refetch } = useApi(
    (signal) => IntelligenceService.getCruiseShare({ from, to, vehicle, signal }),
    [from, to, vehicle],
    { scopeKey: `${from}:${to}:${vehicle}` },
  );
  const rows = data?.items || [];
  const coverageText = cruiseCoverageText(data?.coverage, vehicle);
  return (
    <IntelligenceDataState
      loading={loading}
      error={error}
      isEmpty={!rows.length}
      emptyMessage={
        coverageText || 'No consecutive engine readings with a drive gear for these dates.'
      }
      what="Cruise share"
      onRetry={refetch}
    >
      <IntelCard title="Share of recorded driving time in the cruise band">
        <p>900–1,700 rpm with a drive gear engaged. Gaps over five minutes are excluded.</p>
        {coverageText ? <p>{coverageText}</p> : null}
        <DataTable
          columns={[
            { key: 'registrationNumber', label: 'Truck' },
            {
              key: 'cruisePct',
              label: 'Cruise share',
              align: 'right',
              render: (row) => formatPct(row.cruisePct),
            },
            {
              key: 'drivingMinutes',
              label: 'Recorded driving',
              align: 'right',
              render: (row) => formatDuration(row.drivingMinutes),
            },
          ]}
          rows={rows}
          rowKey={(row) => row.registrationNumber}
        />
      </IntelCard>
    </IntelligenceDataState>
  );
}

export default function CruiseTab({ from, to, vehicle = '', driver = '' }) {
  const [showReadings, setShowReadings] = useState(false);
  if (driver)
    return <InstancesTab kind="cruise" from={from} to={to} vehicle={vehicle} driver={driver} />;
  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        className="intel-link self-start"
        onClick={() => setShowReadings((shown) => !shown)}
      >
        {showReadings ? 'View cruise share' : 'View engine readings'}
      </button>
      {showReadings ? (
        <InstancesTab kind="cruise" from={from} to={to} vehicle={vehicle} />
      ) : (
        <CruiseShare from={from} to={to} vehicle={vehicle} />
      )}
    </div>
  );
}

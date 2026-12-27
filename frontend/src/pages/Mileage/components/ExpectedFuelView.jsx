import React, { useMemo, useState } from 'react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import { dated, dailyGaps } from '@/components/operationalCharts/chartData';
import StatusChip from '../../../components/ui/StatusChip';
import EmptyState from '../../../components/cluster/EmptyState';
import { useApi } from '../../../hooks/useApi';
import { formatKm, formatLitres } from '../../../utils/formatters';
import { MileageApi } from '../mileageApi';
import { dailyRollup, dieselUse } from '../cycleRows';
import InfoTip from './InfoTip';
import TruckSearch from './TruckSearch';
const signed = (v, unit) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(1)}${unit}`);
const COLUMNS = [
  {
    key: 'day',
    label: 'Day',
    width: '20%',
    render: (d) => <span className="num">{d.day}</span>,
  },
  {
    key: 'km',
    label: 'Driven',
    align: 'right',
    width: '20%',
    render: (d) => <span className="num">{formatKm(d.distanceKm)}</span>,
  },
  {
    key: 'used',
    label: 'Used',
    align: 'right',
    width: '20%',
    render: (d) => <span className="mhub-litres">{formatLitres(d.actualL)}</span>,
  },
  {
    key: 'should',
    label: 'Should use',
    align: 'right',
    width: '20%',
    render: (d) => <span className="mhub-litres">{formatLitres(d.expectedL)}</span>,
  },
  {
    key: 'result',
    label: 'Result',
    width: '20%',
    render: (d) => (
      <span className="mhub-cell">
        <StatusChip group="dieselUse" value={dieselUse(d.deviationPct)} fallback="No estimate" />
        <InfoTip
          explanation={{
            title: 'Should have used',
            text: 'Worked out from how this truck burns diesel for the same kind of driving: distance, time standing with the engine on, and speed.',
            lines: [
              ['Used', formatLitres(d.actualL)],
              ['Should use', formatLitres(d.expectedL)],
              ['Difference', `${signed(d.deviationL, ' L')} (${signed(d.deviationPct, '%')})`],
              ['Hours counted', `${d.scored} of ${d.windows}`],
              ['Estimate from', d.source || '—'],
            ],
          }}
        />
      </span>
    ),
  },
];

/**
 * GET /api/fuel-model/expected — diesel a truck used each day against what that
 * driving should have needed (fuelModel flag, OWNER/MANAGER). No estimate yet
 * shows as "—", never as zero. `plate` is the truck a link asked for; picking
 * another one in the list replaces it.
 */
export default function ExpectedFuelView({ range, plate = '', toolbarTarget = null }) {
  const [picked, setVehicleId] = useState('');
  const vehicles = useApi((signal) => MileageApi.vehicles(signal), []);
  const asked = (Array.isArray(vehicles.data) ? vehicles.data : []).find(
    (v) => plate && v.registrationNumber === plate,
  );
  const vehicleId = picked || asked?._id || '';
  const result = useApi(
    (signal) => MileageApi.expected(range, vehicleId, signal),
    [vehicleId, range.from, range.to],
    {
      enabled: Boolean(vehicleId),
      scopeKey: JSON.stringify([vehicleId, range.from, range.to]),
    },
  );
  const list = (Array.isArray(vehicles.data) ? vehicles.data : [])
    .filter(
      (v) =>
        v._id &&
        v.registrationNumber &&
        (!range.manufacturer || (v.manufacturer || 'UNKNOWN') === range.manufacturer),
    )
    .sort((a, b) => a.registrationNumber.localeCompare(b.registrationNumber));
  const days = useMemo(
    () => (vehicleId ? dailyRollup(result.data?.windows || []) : []),
    [vehicleId, result.data],
  );
  const truckPicker = (props) => (
    <TruckSearch
      trucks={list}
      value={vehicleId}
      onChange={setVehicleId}
      loading={vehicles.loading}
      {...props}
    />
  );
  const chooseTruck = truckPicker({
    id: 'expected-empty-truck',
    ariaLabel: 'Choose a truck to compare',
    className: 'mhub-empty-truck',
  });
  const chooseHint = 'Compare daily diesel used with the expected amount.';
  return (
    <div className="mhub mhub-expected-view">
      <OperationalTable
        toolbarTarget={toolbarTarget}
        viewToolbar={truckPicker({ id: 'expected-truck', label: 'Truck', ariaLabel: 'Truck' })}
        chartView={
          !vehicleId ? (
            <EmptyState
              compact
              className="mhub-expected-empty"
              title={chooseTruck}
              hint={chooseHint}
            />
          ) : null
        }
        charts={() => [
          {
            type: 'area',
            title: 'Diesel used vs expected',
            unit: 'L',
            note: 'The expected-use model accounts for distance, speed and engine-on time. The difference uses only hours the model could score.',
            positive: 'Used more than expected',
            negative: 'Used less than expected',
            positiveTone: 'bad',
            points: dailyGaps(
              dated(
                days,
                (day) => day.day,
                (day) => day.deviationL,
                (day) => [
                  [
                    'Actual diesel, scored hours',
                    day.expectedL == null ? null : day.expectedL + day.deviationL,
                    'L',
                  ],
                  ['Expected diesel, scored hours', day.expectedL, 'L'],
                  ['Hours scored', `${day.scored} of ${day.windows}`],
                  ['Estimate source', day.source],
                ],
              ),
            ),
          },
        ]}
        columns={COLUMNS}
        rows={days}
        rowKey={(d) => d.day}
        loading={Boolean(vehicleId) && result.loading && !result.data}
        error={result.error}
        onRetry={result.refetch}
        showing={days.length}
        total={days.length}
        emptyTitle={vehicleId ? 'No driving for this truck in these dates' : chooseTruck}
        emptyHint={vehicleId ? 'Pick a wider date range.' : chooseHint}
      />
    </div>
  );
}

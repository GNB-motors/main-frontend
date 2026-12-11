import SearchableSelect from '@/components/SearchableDropdown/SearchableSelect';
import React, { useMemo, useState } from 'react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import { dated, dailyGaps } from '@/components/operationalCharts/chartData';
import FilterBar from '../../../components/ui/FilterBar';
import StatusChip from '../../../components/ui/StatusChip';
import { useApi } from '../../../hooks/useApi';
import { formatKm, formatLitres } from '../../../utils/formatters';
import { MileageApi } from '../mileageApi';
import { dailyRollup, dieselUse } from '../cycleRows';
import InfoTip from './InfoTip';
const signed = (v, unit) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(1)}${unit}`);
const COLUMNS = [
  {
    key: 'day',
    label: 'Day',
    render: (d) => <span className="num">{d.day}</span>,
  },
  {
    key: 'km',
    label: 'Driven',
    align: 'right',
    render: (d) => <span className="num">{formatKm(d.distanceKm)}</span>,
  },
  {
    key: 'used',
    label: 'Used',
    align: 'right',
    render: (d) => <span className="mhub-litres">{formatLitres(d.actualL)}</span>,
  },
  {
    key: 'should',
    label: 'Should use',
    align: 'right',
    render: (d) => <span className="mhub-litres">{formatLitres(d.expectedL)}</span>,
  },
  {
    key: 'result',
    label: 'Result',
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
 * shows as "—", never as zero.
 */
export default function ExpectedFuelView({ range }) {
  const [vehicleId, setVehicleId] = useState('');
  const vehicles = useApi((signal) => MileageApi.vehicles(signal), []);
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
  return (
    <div className="mhub">
      <FilterBar
        right={
          <div className="date-input-group">
            <label htmlFor="expected-truck">Truck</label>
            <SearchableSelect
              value={vehicleId}
              placeholder="Choose a truck"
              onValueChange={setVehicleId}
              id="expected-truck"
              className="h-9 w-[260px] text-sm"
            >
              {list.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.registrationNumber}
                  {v.model ? ` · ${v.model}` : ''}
                </option>
              ))}
            </SearchableSelect>
          </div>
        }
      />
      <OperationalTable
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
        emptyTitle={vehicleId ? 'No driving for this truck in these dates' : 'Choose a truck'}
        emptyHint={
          vehicleId
            ? 'Pick a wider date range.'
            : 'See the diesel it used each day against what it should have used.'
        }
      />
    </div>
  );
}

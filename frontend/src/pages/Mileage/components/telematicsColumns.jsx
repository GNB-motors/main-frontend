import { DASH } from '@/utils/redesign/format';
import { missingSignalsText } from '@/utils/vehicleSignals';
import InfoTip from '../../../components/redesign/InfoTip';
import telematicsDefNote from '../telematicsDefNote';
import telematicsFuelNote from '../telematicsFuelNote';
import telematicsMileageRate from '../telematicsMileageRate';
import { num, withApprox } from '../telematicsFormat';
import TelematicsDistanceCell from './TelematicsDistanceCell';
import TelematicsNowCell from './TelematicsNowCell';
import TelematicsSplitCell from './TelematicsSplitCell';

/** The columns of the mileage table; a truck's number opens its days. */
export default function telematicsColumns({ onOpenTruck = null } = {}) {
  return [
    {
      key: 'registrationNumber',
      label: 'Truck',
      render: (row) =>
        onOpenTruck ? (
          <button
            type="button"
            className="tmil-plate tmil-plate--open"
            aria-label={`Show the days of ${row.registrationNumber}`}
            onClick={() => onOpenTruck(row)}
          >
            {row.registrationNumber}
          </button>
        ) : (
          <span className="tmil-plate">{row.registrationNumber}</span>
        ),
    },
    { key: 'currentLoad', label: 'Now', render: (row) => <TelematicsNowCell row={row} /> },
    {
      key: 'odometerKm',
      label: 'Distance, km',
      align: 'right',
      sortable: true,
      render: (row) => <TelematicsDistanceCell row={row} />,
    },
    {
      key: 'loadedKm',
      label: 'Loaded · empty · outside, km',
      sortable: true,
      render: (row) => <TelematicsSplitCell row={row} />,
    },
    {
      key: 'fuelL',
      label: 'Diesel, L',
      align: 'right',
      sortable: true,
      render: (row) => (
        <div className="tmil-num">
          <span>{num(row.fuelL, 1, 0)}</span>
          {telematicsFuelNote(row) ? (
            <span
              className="tmil-sub"
              title={(row.fuelL == null && missingSignalsText(row.signals)) || undefined}
            >
              {telematicsFuelNote(row)}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'kmPerL',
      label: 'Mileage (km/L)',
      align: 'right',
      sortable: true,
      render: (row) => {
        const rate = telematicsMileageRate(row);
        const byGps = rate.approx ? 'by GPS km' : `GPS ${num(row.gpsKmPerL, 2)}`;
        return (
          <div className="tmil-num">
            <strong>{withApprox(num(rate.value, 2), rate.approx)}</strong>
            {row.gpsKmPerL != null ? <span className="tmil-sub">{byGps}</span> : null}
          </div>
        );
      },
    },
    {
      key: 'defConsumedL',
      label: 'DEF used, L',
      align: 'right',
      sortable: true,
      render: (row) => (
        <div className="tmil-num">
          <span>{num(row.defConsumedL, 1, 0)}</span>
          {telematicsDefNote(row) && <span className="tmil-sub">{telematicsDefNote(row)}</span>}
        </div>
      ),
    },
    {
      key: 'defToFuelRatioPct',
      label: 'DEF % of diesel',
      align: 'right',
      sortable: true,
      render: (row) =>
        row.defToFuelRatioPct == null ? (
          DASH
        ) : (
          <span className="inline-flex items-center justify-end gap-1">
            {num(row.defToFuelRatioPct, 2)}%
            <InfoTip
              label={`How DEF percentage is calculated for ${row.registrationNumber}`}
              text="DEF used ÷ diesel used × 100, using only the same periods with valid DEF reports. With partial DEF data, the diesel used for this percentage can differ from the full diesel total shown."
              basis={`${num(row.defMatchedFuelL, 1, 0)} L diesel over ${num(row.defCoverageHours, 2)} reported hours`}
            />
          </span>
        ),
    },
  ];
}

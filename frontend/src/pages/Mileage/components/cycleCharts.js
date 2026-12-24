import { bandDeviation, dated, difference } from '@/components/operationalCharts/chartData';
import { formatIstDate } from '../../../utils/redesign/format';
import { DEF_BAND } from '../mileageVerdicts';

const mileageDelta = (row) =>
  row.usualKmPerL > 0 ? difference(row.kmPerL, row.usualKmPerL) : null;

const bandFor = (row) => ({
  min: row.defBand?.min ?? DEF_BAND.min,
  max: row.defBand?.max ?? DEF_BAND.max,
});

const defDelta = (row) => {
  const { min, max } = bandFor(row);
  return bandDeviation(row.defPctOfDiesel, min, max);
};

const mileageDetails = (row) => [
  ['Mileage', row.kmPerL, 'km/L'],
  ['Usual mileage', row.usualKmPerL, 'km/L'],
  ['Diesel used', row.dieselL, 'L'],
  ['Distance', row.km, 'km'],
];

const defDetails = (row) => {
  const { min, max } = bandFor(row);
  const source = {
    IALERT_LIFETIME: 'iALERT consumption counter',
    LEVEL_DROP_X_TANK: 'Estimated from level drop and tank capacity',
  };
  return [
    ['DEF used', row.defL, 'L'],
    ['Diesel used', row.dieselL, 'L'],
    ['DEF share of diesel', row.defPctOfDiesel, '%'],
    ['Normal band', `${min}–${max}%`],
    ['DEF source', source[row.defSource] ?? 'Unavailable'],
  ];
};

export function cycleCharts(rows, onOpenCycles) {
  const closed = rows.filter((row) => row.to);
  const singleTruck = new Set(closed.map((row) => row.registrationNumber)).size <= 1;
  const pointsFor = (value, details) =>
    singleTruck
      ? dated(closed, (row) => row.to, value, details)
      : closed.map((row) => ({
          id: `${row.registrationNumber}-${row.from}-${row.to}`,
          label: `${row.registrationNumber} · ${formatIstDate(row.to)}`,
          value: value(row),
          details: details(row),
          onSelect: onOpenCycles ? () => onOpenCycles(row) : undefined,
        }));
  const type = singleTruck ? 'area' : 'ranking';
  return [
    {
      type,
      title: 'Fill-to-fill mileage vs usual',
      unit: 'km/L',
      signed: true,
      positive: 'Higher mileage',
      negative: 'Lower mileage',
      positiveTone: 'good',
      negativeTone: 'bad',
      note: singleTruck
        ? 'Each point compares a completed cycle with the truck’s usual mileage on the cycle closing date.'
        : 'Cycles ranked by absolute difference from each truck’s usual mileage. Select a cycle to see that truck’s trend.',
      points: pointsFor(mileageDelta, mileageDetails),
    },
    {
      type,
      title: 'Fill-to-fill DEF consumption vs dosing band',
      unit: 'pp',
      signed: true,
      positive: 'Above band',
      negative: 'Below band',
      positiveTone: 'bad',
      negativeTone: 'watch',
      note: 'DEF as a share of diesel, shown in percentage points from the nearest bound. Zero is within band. Uses the truck’s band where available and the Mileage view’s 3–6% band otherwise.',
      points: pointsFor(defDelta, defDetails),
    },
  ];
}

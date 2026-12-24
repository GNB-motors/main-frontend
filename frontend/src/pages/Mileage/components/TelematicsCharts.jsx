import EmptyState from '@/components/cluster/EmptyState';
import telematicsDistanceCheck from '../telematicsDistanceCheck';
import telematicsModelGroups from '../telematicsModelGroups';
import TelematicsModelPanels from './TelematicsModelPanels';
import TelematicsScatter from './TelematicsScatter';

const n = (v, digits = 0) =>
  v == null ? '—' : v.toLocaleString('en-IN', { maximumFractionDigits: digits });

function distanceChart(rows) {
  const points = rows
    .filter((r) => r.odometerKm > 0 && r.gpsKm != null)
    .map((r) => {
      const check = telematicsDistanceCheck(r);
      return {
        id: r.registrationNumber,
        x: r.odometerKm,
        y: r.gpsKm,
        cls: 'tmil-g0',
        outlier: check.flagged,
        labelled: check.flagged,
        label: r.registrationNumber,
        value: `GPS ${n(r.gpsKm)} km`,
        details: [`Odometer ${n(r.odometerKm)} km`, check.text].filter(Boolean),
      };
    });
  if (!points.length) return null;
  return {
    title: 'GPS distance against odometer',
    subtitle:
      'On the line both agree; GPS normally sits a little under it, inside the shaded wedge. A ringed truck is off by more than 25%: its odometer or its GPS needs a look.',
    xLabel: 'Odometer, km',
    yLabel: 'GPS, km',
    points,
    band: { ratio0: 0.75, ratio1: 1.15 },
    sameScale: true,
    legend: [
      {
        key: 'ok',
        shape: 'dot',
        cls: 'tmil-g0',
        label: 'Agree',
        count: points.filter((p) => !p.outlier).length,
      },
      { key: 'line', shape: 'line', label: 'GPS = odometer' },
      {
        key: 'out',
        shape: 'ring',
        label: 'Off by more than 25%',
        count: points.filter((p) => p.outlier).length,
      },
    ],
  };
}

/**
 * Chart view of the telematics table: every truck a dot, so the ones far
 * from the rest stand out. km/L against distance in one panel per truck
 * model, and GPS against the odometer.
 */
export default function TelematicsCharts({ rows }) {
  const hasMileage = Boolean(telematicsModelGroups(rows).domain);
  const distance = distanceChart(rows);
  if (!hasMileage && !distance) {
    return (
      <EmptyState
        title="No truck has distance and diesel in these dates"
        hint="A truck shows here once its tracker reports both its odometer and its fuel counter."
      />
    );
  }
  return (
    <div className="tmil-charts">
      {hasMileage ? <TelematicsModelPanels rows={rows} /> : null}
      {distance ? <TelematicsScatter {...distance} /> : null}
    </div>
  );
}

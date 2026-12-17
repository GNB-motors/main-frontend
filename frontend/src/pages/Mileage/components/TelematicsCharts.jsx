import EmptyState from '@/components/cluster/EmptyState';
import telematicsClusters from '../telematicsClusters';
import telematicsDistanceCheck from '../telematicsDistanceCheck';
import convexHull from '../convexHull';
import TelematicsScatter from './TelematicsScatter';

const n = (v, digits = 0) =>
  v == null ? '—' : v.toLocaleString('en-IN', { maximumFractionDigits: digits });
const GROUP_CLASS = ['tmil-g0', 'tmil-g1', 'tmil-g2'];

function mileageChart(rows) {
  const { groups, points, excluded } = telematicsClusters(rows);
  if (!points.length) return null;
  const outliers = points.filter((p) => p.outlier);
  const plotted = points.map((p) => ({
    id: p.registrationNumber,
    x: p.odometerKm,
    y: p.kmPerL,
    cls: GROUP_CLASS[p.group],
    outlier: p.outlier,
    labelled: p.outlier,
    label: p.registrationNumber,
    value: `${n(p.kmPerL, 2)} km/L`,
    details: [
      `${n(p.odometerKm)} km · ${p.fuelL != null ? `${n(p.fuelL, 1)} L` : 'no diesel'}`,
      p.outlier
        ? `Far from its group (${n(groups[p.group].kmPerL, 2)} km/L)`
        : `Group ${p.group + 1}`,
    ],
  }));
  return {
    title: 'Mileage against distance',
    subtitle: `Trucks that run alike are grouped (k-means, ${groups.length} groups); ✕ marks each group's centre. A ringed truck's km/L is far from its own group's.${
      excluded ? ` ${excluded} truck${excluded === 1 ? '' : 's'} under 100 km not shown.` : ''
    }`,
    xLabel: 'Distance, km (odometer)',
    yLabel: 'km/L',
    points: plotted,
    groups: groups.map((g) => {
      const members = points.filter((p) => p.group === g.id && !p.outlier);
      return {
        id: g.id,
        cls: GROUP_CLASS[g.id],
        hull: convexHull(members.map((p) => [p.odometerKm, p.kmPerL])),
        center: [g.km, g.kmPerL],
      };
    }),
    legend: [
      ...groups.map((g) => ({
        key: `g${g.id}`,
        shape: 'dot',
        cls: GROUP_CLASS[g.id],
        label: `Group ${g.id + 1} · ${n(g.kmPerL, 2)} km/L · ${n(g.km)} km avg`,
        count: g.size,
      })),
      { key: 'out', shape: 'ring', label: 'Far from its group', count: outliers.length },
    ],
  };
}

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
 * from the rest stand out. km/L against distance (grouped), and GPS against
 * the odometer.
 */
export default function TelematicsCharts({ rows }) {
  const charts = [mileageChart(rows), distanceChart(rows)].filter(Boolean);
  if (!charts.length) {
    return (
      <EmptyState
        title="No truck has distance and diesel in these dates"
        hint="A truck shows here once its tracker reports both its odometer and its fuel counter."
      />
    );
  }
  return (
    <div className="tmil-charts">
      {charts.map((chart) => (
        <TelematicsScatter key={chart.title} {...chart} />
      ))}
    </div>
  );
}

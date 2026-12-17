import telematicsModelGroups from '../telematicsModelGroups';
import TelematicsScatter from './TelematicsScatter';

const n = (v, digits = 0) =>
  v == null ? '—' : v.toLocaleString('en-IN', { maximumFractionDigits: digits });
const trucks = (count) => `${count} truck${count === 1 ? '' : 's'}`;

function panelProps(p, domain) {
  const far = p.points.filter((t) => t.outlier).length;
  return {
    title: p.family,
    subtitle: [
      trucks(p.trucks),
      `median ${n(p.medianKmPerL, 2)} km/L`,
      p.judged ? (far ? `${far} far from the rest` : null) : 'too few to compare',
    ]
      .filter(Boolean)
      .join(' · '),
    xLabel: 'km',
    yLabel: 'km/L',
    compact: true,
    domain,
    refY: { y: p.medianKmPerL, label: `${n(p.medianKmPerL, 2)}` },
    points: p.points.map((t) => {
      // A far truck beyond the shared scale sits on the panel's edge; its
      // label says which way and carries the real figure.
      const [low, high] = domain.y;
      const edge = t.kmPerL > high ? '↑' : t.kmPerL < low ? '↓' : '';
      return {
        id: t.registrationNumber,
        x: t.odometerKm,
        y: Math.min(high, Math.max(low, t.kmPerL)),
        cls: 'tmil-g0',
        outlier: t.outlier,
        labelled: t.outlier,
        label: t.outlier
          ? `${t.registrationNumber} ${edge}${n(t.kmPerL, 1)}`
          : t.registrationNumber,
        value: `${n(t.kmPerL, 2)} km/L`,
        details: [
          `${n(t.odometerKm)} km · ${t.fuelL != null ? `${n(t.fuelL, 1)} L` : 'no diesel'}`,
          p.family === t.family ? null : t.family,
          t.outlier ? `Far from the ${t.family} median (${n(p.medianKmPerL, 2)} km/L)` : null,
        ].filter(Boolean),
      };
    }),
  };
}

/**
 * Mileage against distance, one small panel per truck model, all on the same
 * scales: a truck is compared with trucks of its own model, never with the
 * fleet. The line is the model's median; a ringed truck is far from it.
 */
export default function TelematicsModelPanels({ rows }) {
  const { panels, other, excluded, domain } = telematicsModelGroups(rows);
  if (!domain) return null;
  const all = other ? [...panels, other] : panels;
  const far = all.reduce((sum, p) => sum + p.points.filter((t) => t.outlier).length, 0);
  return (
    <section className="tmil-chart" aria-label="Mileage by truck model">
      <div className="tmil-chart-head">
        <h3>Mileage by truck model</h3>
        <p>
          One panel per model, all on the same scales; each dot is a truck, km across and km/L up.
          The line is the model&apos;s median km/L, and a ringed truck is far from it, compared only
          with trucks of its own model.
          {excluded ? ` ${trucks(excluded)} under 100 km not shown.` : ''}
        </p>
      </div>
      <ul className="tmil-legend">
        <li>
          <span className="tmil-key-median" aria-hidden="true" />
          Model median
        </li>
        <li>
          <span className="tmil-key-ring" aria-hidden="true" />
          Far from its model
          <span>{far}</span>
        </li>
      </ul>
      <div className="tmil-panels">
        {all.map((p) => (
          <TelematicsScatter key={p.family} {...panelProps(p, domain)} />
        ))}
      </div>
    </section>
  );
}

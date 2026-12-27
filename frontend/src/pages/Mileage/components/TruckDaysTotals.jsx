import { num, wholeKm, withApprox } from '../telematicsFormat';
import telematicsMileageRate from '../telematicsMileageRate';

/** The truck's figures for the dates: the days added up, and the km of silent spells apart. */
export default function TruckDaysTotals({ total, showDiesel }) {
  const rate = telematicsMileageRate(total);
  const figures = [
    ['Distance', withApprox(`${wholeKm(total.distanceKm)} km`, total.distanceSource === 'GPS')],
    total.silentKm >= 1 ? ['Not reported', `+${wholeKm(total.silentKm)} km`] : null,
    showDiesel ? ['Diesel', `${num(total.fuelL, 1, 0)} L`] : null,
    showDiesel ? ['Mileage', `${withApprox(num(rate.value, 2), rate.approx)} km/L`] : null,
  ].filter(Boolean);
  return (
    <dl className="tdays-totals">
      {figures.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

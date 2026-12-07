import './TripFuelDrops.css';
/**
 * "Only trips with fuel drops" — a toggle kept in the URL (`fuelDrops=1`) so a
 * shared link and Back keep it, and the trip page's back link returns to it.
 */
export default function FuelDropsFilter({ searchParams, setSearchParams }) {
  const on = searchParams.get('fuelDrops') === '1';
  return (
    <button
      type="button"
      className={`atx-btn atx-btn--sm atx-fuel-filter${on ? ' is-on' : ''}`}
      aria-pressed={on}
      onClick={() => {
        const next = new URLSearchParams(searchParams);
        if (on) next.delete('fuelDrops');
        else next.set('fuelDrops', '1');
        next.delete('page');
        setSearchParams(next, { replace: true });
      }}
    >
      Only trips with fuel drops
    </button>
  );
}

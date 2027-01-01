import { useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Droplets, MapPin } from 'lucide-react';
import { IntelligenceViewSwitcher } from './IntelligenceWorkspace.jsx';
import FuelCases from '../FuelInsights/fuelChecks/FuelCases';
import WatchPlaces from '../FuelInsights/fuelChecks/WatchPlaces';
import { tabOf } from '../FuelInsights/fuelChecks/fuelChecksModel';
import './drivingReference.css';
import './IntelligencePage.css';
import '../FuelInsights/fuelChecks/fuelChecks.css';

const TABS = [
  { id: 'cases', label: 'Cases', icon: <Droplets size={14} aria-hidden="true" />, View: FuelCases },
  {
    id: 'places',
    label: 'Places to watch',
    icon: <MapPin size={14} aria-hidden="true" />,
    View: WatchPlaces,
  },
];

/** Diesel that left a truck: the cases, and the places where it happened before. */
export default function FuelRiskTab({ from, to, vehicle = '', driver = '' }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  // An alert of a place links here with the place's id: it has a page of its own.
  const place = searchParams.get('hotspot');
  useEffect(() => {
    if (!place) return;
    navigate(`/fuel-checks/hotspot/${encodeURIComponent(place)}`, {
      replace: true,
      state: { backTo: `${location.pathname}${location.search}` },
    });
  }, [place, navigate, location.pathname, location.search]);

  const active = tabOf(searchParams);
  const { View } = TABS.find((tab) => tab.id === active);
  const select = (id) =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      // The words of older links would win over the tab that was just picked.
      ['fuelView', 'fuelSubview', 'fuelCell', 'fuelSource', 'case'].forEach((k) => next.delete(k));
      next.set('fuelTab', id);
      return next;
    });

  if (place) return null;
  return (
    <div className="intel-driving-tab fck">
      <IntelligenceViewSwitcher label="Fuel views">
        {TABS.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active === id}
            className="intel-segment"
            onClick={() => select(id)}
          >
            {icon}
            {label}
          </button>
        ))}
      </IntelligenceViewSwitcher>
      <View from={from} to={to} vehicle={vehicle} driver={driver} />
    </div>
  );
}

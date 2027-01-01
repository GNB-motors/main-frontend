import MileageKpiBar from './MileageKpiBar';
import TelematicsSummaryCards from './TelematicsSummaryCards';

/** The cards of the views that do not bring their own; each opens its list. */
export default function MileageSummary({
  telematics,
  range,
  showFleetKmL,
  refreshKey,
  onOpenView,
}) {
  if (telematics)
    return (
      <TelematicsSummaryCards
        vehicles={telematics.data?.vehicles}
        summary={telematics.data?.summary}
        manufacturer={range.manufacturer}
        loading={telematics.loading}
      />
    );
  const openFills = (fillStatus) => () =>
    onOpenView('live', null, { fillStatus, fillFuel: 'DIESEL', search: null });
  return (
    <MileageKpiBar
      key={`kpis-${range.manufacturer}`}
      range={range}
      showFleetKmL={showFleetKmL}
      onOpenPerformance={() => onOpenView('mileage', 'vehicles', { search: null })}
      onOpenSpend={openFills(null)}
      onOpenCoverage={openFills('unverified')}
      onOpenCheck={openFills('flagged')}
      refreshKey={refreshKey}
    />
  );
}

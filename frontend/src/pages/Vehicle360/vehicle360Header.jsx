import { Link } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import { formatKm, formatNum, timeAgo } from '../../utils/formatters';
import { formatDateIST } from '../../utils/dateUtils';
import FleetLinkVehicleNotice from '../../components/FleetLinkVehicleNotice.jsx';
import EmissionNorm from './EmissionNorm.jsx';
import { isBs6Vehicle, providerLabel, providerPill } from './vehicle360Provider.js';
import {
  statusChips,
  serviceState,
  fuelReading,
  defReading,
  coverageSources,
  daysSince,
  READING,
} from './vehicle360Logic';
import { ratioText, truckCell, varianceText } from '../MileageRollup/mileageRollupView.js';

const VehicleModel3D = lazy(() => import('./VehicleModel3D'));
const VehicleMiniMap = lazy(() => import('./VehicleMiniMap'));

/** Donut geometry from the source design: r=26, stroke 6, rotated -90°. */
const RING_R = 26;
const RING_C = 2 * Math.PI * RING_R;

export function Breadcrumbs({ reg }) {
  return (
    <nav className="v360-crumbs" aria-label="Breadcrumb">
      <Link to="/live-tracking">Fleet</Link>
      <span className="v360-crumbs-sep" aria-hidden="true">
        /
      </span>
      <Link to="/vehicles">Vehicles</Link>
      <span className="v360-crumbs-sep" aria-hidden="true">
        /
      </span>
      <span className="v360-crumbs-current" aria-current="page">
        {reg}
      </span>
    </nav>
  );
}

function Pill({ tone, label }) {
  return (
    <span className={`v360-pill v360-pill--${tone}`}>
      <span className="v360-pill-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

function descriptorOf(fleetMaster, fleetEdge) {
  return [
    [
      fleetEdge?.manufacturer || fleetMaster?.manufacturer,
      fleetEdge?.vehicleModel || fleetMaster?.model,
    ]
      .filter(Boolean)
      .join(' '),
    fleetMaster?.vehicleCategory || fleetEdge?.vehicleType,
    fleetEdge?.fuelType,
    fleetEdge?.emissionNorm,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Identity strip: who this is, what state it's in, what you can do about it. */
export function IdentityStrip({
  reg,
  fleetMaster,
  fleetEdge,
  livePosition,
  prediction,
  telematicsProvider,
}) {
  const chips = [
    providerPill(telematicsProvider),
    ...statusChips({ fleetMaster, livePosition, prediction }),
  ].filter(Boolean);
  const descriptor = descriptorOf(fleetMaster, fleetEdge);
  const svc = serviceState(prediction);

  return (
    <div className="v360-idstrip">
      <span className="v360-idmark" aria-hidden="true">
        <svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2.5 6.5h10v9h-10z" />
          <path d="M12.5 9.5h4.6l2.9 3v3h-7.5z" />
          <circle cx="6" cy="17" r="1.7" />
          <circle cx="16" cy="17" r="1.7" />
        </svg>
      </span>

      <div style={{ minWidth: 0 }}>
        <h1 className="v360-idtitle">{reg}</h1>
        {descriptor ? <p className="v360-idsub">{descriptor}</p> : null}
      </div>

      {chips.length ? (
        <div className="v360-idpills">
          {chips.map((c) => (
            <Pill
              key={c.id}
              tone={
                c.tone === 'crit'
                  ? 'crit'
                  : c.tone === 'warn'
                    ? 'warn'
                    : c.tone === 'ok'
                      ? 'ok'
                      : 'grey'
              }
              label={c.label}
            />
          ))}
        </div>
      ) : null}

      <div className="v360-idactions">
        <FleetLinkVehicleNotice reg={reg} />
        {svc.level === 'critical' || svc.level === 'warn' ? (
          <Link
            to="/vehicles/service-intelligence/add-service"
            className="v360-btn v360-btn--primary"
          >
            Book this service
          </Link>
        ) : null}
        <Link to="/mileage-tracking/new" className="v360-btn">
          Log fuel
        </Link>
        <Link to="/live-tracking" className="v360-btn">
          Track
        </Link>
      </div>
    </div>
  );
}

function Readout({ label, value, sub, crit }) {
  return (
    <span className={`v360-readout ${crit ? 'v360-readout--crit' : ''}`.trim()}>
      <span className="v360-readout-label">
        <span className="v360-readout-dot" aria-hidden="true" />
        {label}
      </span>
      <span className="v360-readout-value">{value}</span>
      <span className="v360-readout-sub">{sub}</span>
    </span>
  );
}

/** Exported so panel cards (e.g. the Services donut) can reuse the same gauge. */
export function Ring({ pct, stroke, ink, big, label, sub, dashed }) {
  const on = Math.max(0, Math.min(1, pct)) * RING_C;
  const dash = dashed ? '3 7' : `${on.toFixed(1)} ${(RING_C - on).toFixed(1)}`;
  return (
    <div className="v360-ring">
      <span className="v360-ring-svg">
        <svg width="62" height="62" viewBox="0 0 62 62" aria-hidden="true">
          <circle cx="31" cy="31" r={RING_R} fill="none" stroke="var(--line)" strokeWidth="6" />
          <circle
            cx="31"
            cy="31"
            r={RING_R}
            fill="none"
            stroke={stroke}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={dash}
          />
        </svg>
        <span className="v360-ring-big" style={{ color: ink }}>
          {big}
        </span>
      </span>
      <span style={{ minWidth: 0 }}>
        <span className="v360-ring-label">{label}</span>
        <span className="v360-ring-sub">{sub}</span>
      </span>
    </div>
  );
}

/**
 * A `Ring` for a percentage-style telemetry reading (fuel, DEF) — shared so
 * the two gauges can't drift out of sync on what "no data" vs "no unit"
 * looks like.
 */
function LevelRing({ reading, label }) {
  return (
    <Ring
      pct={reading.state === READING.OK && reading.unit === '%' ? reading.value / 100 : 0}
      dashed={reading.state !== READING.OK}
      stroke={reading.state === READING.OK ? 'var(--erp)' : 'var(--grey)'}
      ink="var(--ink3)"
      big={
        reading.state === READING.OK
          ? reading.unit === '%'
            ? `${formatNum(reading.value)}%`
            : formatNum(reading.value)
          : '—'
      }
      label={label}
      sub={
        reading.state === READING.NO_UNIT
          ? 'no unit reported by the sensor'
          : reading.state === READING.NO_DATA
            ? 'no reading yet'
            : 'last live reading'
      }
    />
  );
}

/**
 * Average mileage, from THE one fleet-mileage rollup (plan item 10, task C2).
 *
 * This is km per LITRE — Σ km ÷ Σ litres over the truck's completed fill-to-fill
 * cycles — which is the number "average mileage" has always meant in this
 * product. It used to print km/day, which rewarded a truck that parks and was
 * not what the label said.
 *
 * The billed ratio and the telemetry ratio are two separate measurements and are
 * shown as two: they disagree, and neither one silently stands in for the other.
 * The billed one prints the km and litres it is standing on, because a ratio with
 * no weight behind it cannot be argued with.
 *
 * This replaces a "Distance, 30 d" ring that filled against a hard-coded 5000 km
 * and used a second, private distance rollup of the odometer history. There is
 * no honest percentage for "how far should this truck have gone", so the ring
 * went and the measurement it was standing in for came with it.
 */
export function MileageReadout({ mileage }) {
  const kmPerLitre = mileage?.kmPerLitre ?? mileage ?? null;
  const billed = truckCell(kmPerLitre);
  const ecuKmPerL = kmPerLitre?.ecuKmPerL ?? null;
  const variance = varianceText(kmPerLitre);

  return (
    <div className="v360-mileage">
      <Link to="/mileage-rollup?days=30" className="v360-mileage-link">
        <span className="v360-mileage-label">Average mileage</span>
        <span className="v360-mileage-pair">
          <span className="v360-mileage-cell">
            <span className="v360-mileage-value">{billed.value}</span>
            <span className="v360-mileage-unit">km/L</span>
          </span>
          <span className="v360-mileage-sep" aria-hidden="true">
            /
          </span>
          <span className="v360-mileage-cell">
            <span className="v360-mileage-value is-secondary">
              {ecuKmPerL == null ? '—' : ratioText(ecuKmPerL)}
            </span>
            <span className="v360-mileage-unit">km/L ECU</span>
          </span>
        </span>
      </Link>
      <span className="v360-mileage-note">
        {billed.state === 'ok'
          ? `${billed.detail}${variance ? ` · ${variance}` : ''}`
          : billed.detail}
      </span>
    </div>
  );
}

/**
 * Hero: the orbitable model with its readings underneath, the two level rings,
 * the mileage readout and the registry column. Readings sit in a row below the
 * truck rather than as pins on it — they are telemetry, not parts of the
 * vehicle.
 */
export function HeroRow({
  reg,
  fleetMaster,
  fleetEdge,
  health,
  livePosition,
  prediction,
  coverage,
  ialert,
  telematicsProvider,
  mileage,
}) {
  const svc = serviceState(prediction);
  const bs6 = isBs6Vehicle(ialert, fleetEdge);
  const fuel = fuelReading(health);
  const def = defReading(health);
  const telemetryAge = daysSince(health?.pulledAt);

  const odoSub =
    health?.pulledAt != null ? `CAN reading · ${timeAgo(health.pulledAt)}` : 'no reading yet';

  const rcExpiry = (fleetMaster?.documents || []).find((d) => d.docType === 'RC')?.expiryDate;

  // Manual spec sheet first (matches the reference design's static-info
  // block), then the FleetEdge/fleet-master identity facts underneath.
  const specRows = [
    ['Body type', fleetMaster?.bodyType, false],
    ['Color', fleetMaster?.color, false],
    ['GVM', fleetMaster?.gvm, false],
    ['Registration', reg, true],
    [
      'Status',
      fleetMaster?.status ? fleetMaster.status.replace(/_/g, ' ').toLowerCase() : null,
      false,
    ],
    ['Year', fleetMaster?.manufactureYear, false],
    ['State', fleetMaster?.registrationState, false],
    ['Reg. expiry', rcExpiry ? formatDateIST(rcExpiry) : null, false],
  ].filter(([, v]) => v);

  const registry = [
    ['Manufacturer', fleetEdge?.manufacturer || fleetMaster?.manufacturer, false],
    ['Model', fleetEdge?.vehicleModel || fleetMaster?.model, false],
    ['Category', fleetMaster?.vehicleCategory || fleetEdge?.vehicleType, false],
    ['Line of business', fleetEdge?.lobName, false],
    [
      'Emission norm',
      (fleetEdge?.emissionNorm || bs6) && <EmissionNorm norm={fleetEdge?.emissionNorm} bs6={bs6} />,
      false,
    ],
    ['VIN / chassis', fleetEdge?.vin || fleetMaster?.chassisNumber, true],
    ['Engine number', fleetEdge?.engineNumber, true],
    ['Provider', providerLabel(telematicsProvider), false],
    ['Known to', coverageSources(coverage).join(' · '), false],
  ].filter(([, v]) => v);

  return (
    <div className="v360-hero">
      <div className="v360-modelcard">
        <div className="v360-modelwrap">
          <Suspense fallback={<div className="v360-model" />}>
            <VehicleModel3D label={`3-D model of ${reg}`} />
          </Suspense>

          <div className="v360-readouts">
            <Readout
              label="Odometer"
              value={health?.canOdo != null ? formatKm(health.canOdo) : '—'}
              sub={odoSub}
            />
            <Readout
              label="Engine hours"
              value={
                health?.engineRunHour != null
                  ? `${formatNum(health.engineRunHour, { decimals: 1 })} h`
                  : '—'
              }
              sub="since telemetry start"
            />
            <Readout
              label="Service"
              crit={svc.overdue}
              value={svc.km != null ? formatKm(svc.km) : svc.level === 'none' ? '—' : svc.label}
              sub={
                svc.level === 'none'
                  ? 'no forecast yet'
                  : svc.overdue
                    ? `past due${svc.days != null ? ` · ${svc.days} days` : ''}`
                    : `to go${svc.days != null ? ` · ${svc.days} days` : ''}`
              }
            />
            <Readout
              label="Speed"
              value={livePosition?.speed != null ? `${formatNum(livePosition.speed)} km/h` : '—'}
              sub={
                livePosition?.eventDateTime ? timeAgo(livePosition.eventDateTime) : 'no live fix'
              }
            />
          </div>
        </div>

        <div className="v360-rings">
          <LevelRing reading={fuel} label="Fuel level" />
          <LevelRing reading={def} label="DEF level" />
        </div>

        <MileageReadout mileage={mileage} />
      </div>

      <aside className="v360-registry">
        <Suspense fallback={<div className="v360-minimap v360-minimap--loading" />}>
          <VehicleMiniMap livePosition={livePosition} />
        </Suspense>

        {specRows.length ? (
          <dl className="v360-spec-grid">
            {specRows.map(([k, v, code]) => (
              <RegistryRow key={k} k={k} v={v} code={code} />
            ))}
          </dl>
        ) : null}

        <div className="v360-card-head">
          <p className="v360-card-title">Registry</p>
          {telemetryAge != null ? (
            <span className="v360-readout-sub">telemetry {timeAgo(health.pulledAt)}</span>
          ) : null}
        </div>
        {registry.length ? (
          <dl>
            {registry.map(([k, v, code]) => (
              <RegistryRow key={k} k={k} v={v} code={code} />
            ))}
          </dl>
        ) : (
          <div className="v360-empty">
            <span className="v360-empty-title">No registry data</span>
            <span className="v360-empty-hint">
              Neither the fleet master nor FleetEdge knows this registration.
            </span>
          </div>
        )}
      </aside>
    </div>
  );
}

/** dt/dd pair — a component so the grid stays a single <dl>. */
function RegistryRow({ k, v, code }) {
  return (
    <>
      <dt>{k}</dt>
      <dd className={code ? 'is-code' : undefined}>{v}</dd>
    </>
  );
}

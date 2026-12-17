import { useEffect } from 'react';
import Link from '../../../components/redesign/FleetLink';
import { formatInIST } from '../../../utils/dateUtils';

function fmtKm(v) {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  return `${Math.round(Number(v)).toLocaleString('en-IN')} km`;
}

function fmtSignedKm(v) {
  if (v == null || !Number.isFinite(Number(v))) return '—';
  const n = Math.round(Number(v));
  return `${n > 0 ? '+' : ''}${n.toLocaleString('en-IN')} km`;
}

function fmtDateTime(v) {
  if (!v) return '—';
  return formatInIST(v, 'D MMM, h:mm a') || '—';
}

export default function OdometerVarianceModal({ item, onClose }) {
  useEffect(() => {
    if (!item) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  const plate = item.name || item.id;
  const truth = item.usage?.truth || {};
  const ours = item.usage?.ours || {};
  const variance =
    truth.unexplainedKm ??
    truth.gapKm ??
    (truth.odometerKm != null && truth.groundKm != null ? truth.odometerKm - truth.groundKm : null);
  const absVar = variance != null ? Math.abs(Number(variance)) : 0;
  const tone = absVar >= 100 ? 'bad' : absVar >= 25 ? 'warn' : 'ok';

  return (
    <div
      className="dr-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dr-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dr-odo-modal-title"
      >
        <div className="dr-modal-head">
          <div>
            <h3 id="dr-odo-modal-title" className="dr-modal-title">
              {plate} · Odometer variance
            </h3>
            <p className="dr-modal-sub">
              {item.from && item.to ? `${item.from} to ${item.to}` : 'Recent reconciliation window'}
            </p>
          </div>
          <button
            type="button"
            className="dr-modal-close"
            onClick={onClose}
            aria-label="Close preview"
          >
            ×
          </button>
        </div>

        <div className="dr-modal-kpis">
          <div className="dr-modal-kpi">
            <span>Odometer distance</span>
            <strong>{fmtKm(truth.odometerKm)}</strong>
          </div>
          <div className="dr-modal-kpi">
            <span>Ground distance</span>
            <strong>{fmtKm(truth.groundKm)}</strong>
          </div>
          <div className="dr-modal-kpi" data-tone={tone}>
            <span>Variance</span>
            <strong>{item.score ?? fmtSignedKm(variance)}</strong>
          </div>
        </div>

        <dl className="dr-modal-facts">
          <div>
            <dt>Reconciliation windows</dt>
            <dd>{truth.windows != null ? truth.windows : '—'}</dd>
          </div>
          <div>
            <dt>Raw gap (Odo − Ground)</dt>
            <dd>{fmtSignedKm(truth.gapKm)}</dd>
          </div>
          {truth.unexplainedKm != null ? (
            <div>
              <dt>Unexplained variance</dt>
              <dd>{fmtSignedKm(truth.unexplainedKm)}</dd>
            </div>
          ) : null}
          <div>
            <dt>Covered span</dt>
            <dd>
              {truth.coveredFrom || truth.coveredTo
                ? `${fmtDateTime(truth.coveredFrom)} → ${fmtDateTime(truth.coveredTo)}`
                : '—'}
            </dd>
          </div>
          {ours.km != null ? (
            <div>
              <dt>Telemetry distance</dt>
              <dd>
                {fmtKm(ours.km)}
                {ours.providers?.length ? ` (${ours.providers.join(', ')})` : ''}
              </dd>
            </div>
          ) : null}
          {ours.litres != null ? (
            <div>
              <dt>Fuel burned (telemetry)</dt>
              <dd>
                {`${Math.round(ours.litres).toLocaleString('en-IN')} L`}
                {ours.kmPerL != null ? ` · ${ours.kmPerL} km/L` : ''}
              </dd>
            </div>
          ) : null}
        </dl>

        <div className="dr-modal-actions">
          <Link
            to={`/vehicles/${encodeURIComponent(plate)}?tab=fuel`}
            className="dr-btn dr-btn--small"
          >
            Fuel logs
          </Link>
          <Link
            to={`/vehicles/${encodeURIComponent(plate)}?tab=telemetry`}
            className="dr-btn dr-btn--small"
          >
            Telemetry
          </Link>
          <Link
            to={`/vehicles/${encodeURIComponent(plate)}?tab=trips`}
            className="dr-btn dr-btn--small"
          >
            Trips
          </Link>
          <Link to={`/vehicles/${encodeURIComponent(plate)}`} className="dr-btn dr-btn--small">
            Vehicle 360 →
          </Link>
        </div>
      </div>
    </div>
  );
}

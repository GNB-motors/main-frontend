import { useEffect, useState } from 'react';
import renderIconSvg from './renderIconSvg.jsx';
import { getManufacturerCatalog } from '../../services/manufacturerService';
import { LiveTrackingService } from './LiveTrackingService.jsx';

/**
 * Quick-add a WheelsEye-tracked truck to the org's Vehicles list.
 *
 * WheelsEye sends no chassis number, so it is optional here. The owner picks the
 * manufacturer so the truck is classified; the backend matches it to the live
 * feed by registration.
 */
export default function AddWheelseyeVehicleDialog({ plate, onClose, onAdded, showToast }) {
  const [options, setOptions] = useState([]);
  const [catalogState, setCatalogState] = useState('loading');
  const [manufacturer, setManufacturer] = useState('');
  const [model, setModel] = useState('');
  const [chassis, setChassis] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setCatalogState('loading');
    getManufacturerCatalog()
      .then((rows) => {
        if (!active) return;
        setOptions(Array.isArray(rows) ? rows : []);
        setCatalogState('ready');
      })
      .catch(() => {
        if (active) setCatalogState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  const submit = async () => {
    if (!manufacturer || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await LiveTrackingService.quickRegisterWheelseye({
        registrationNumber: plate,
        manufacturer,
        model: model.trim() || undefined,
        chassisNumber: chassis.trim() || undefined,
      });
      showToast?.(`${plate} added to your Vehicles`);
      onAdded?.();
      onClose();
    } catch (err) {
      setError(err?.message || 'Could not add this vehicle. Try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="sharedlg-scrim">
      <button
        type="button"
        className="sharedlg-scrimbtn"
        aria-label="Close add vehicle dialog"
        onClick={onClose}
      />
      <div className="sharedlg" role="dialog" aria-label="Add WheelsEye vehicle">
        <div className="sharedlg-head">
          <div>
            <div className="sharedlg-title">Add to Vehicles</div>
            <div className="sharedlg-sub">{plate} · tracked by WheelsEye</div>
          </div>
          <button className="sharedlg-x" aria-label="Close" onClick={onClose}>
            {renderIconSvg('x', 16)}
          </button>
        </div>

        <p className="sharedlg-note">
          Pick the manufacturer. WheelsEye doesn’t send a chassis number, so add it only if you have
          it. We match the truck to the live feed by its registration.
        </p>

        <div className="sharedlg-field">
          <span className="sharedlg-label">Manufacturer</span>
          {catalogState === 'loading' ? (
            <small role="status">Loading manufacturers…</small>
          ) : catalogState === 'error' ? (
            <small role="status">Could not load manufacturers.</small>
          ) : (
            <div className="sharedlg-opts sharedlg-opts--wrap">
              {options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={manufacturer === o.value}
                  onClick={() => setManufacturer(o.value)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="sharedlg-field">
          <span className="sharedlg-label">Model (optional)</span>
          <input
            className="sharedlg-input"
            aria-label="Model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="e.g. LPT 2518"
            autoComplete="off"
            maxLength={60}
          />
        </div>

        <div className="sharedlg-field">
          <span className="sharedlg-label">Chassis number (optional)</span>
          <input
            className="sharedlg-input"
            aria-label="Chassis number"
            value={chassis}
            onChange={(e) => setChassis(e.target.value.toUpperCase())}
            placeholder="From the RC, if you have it"
            autoComplete="off"
            maxLength={40}
          />
        </div>

        {error ? (
          <p className="sharedlg-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="sharedlg-actions">
          <button type="button" className="sharedlg-cancel" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            type="button"
            className="sharedlg-primary"
            onClick={submit}
            disabled={!manufacturer || submitting}
          >
            {submitting ? 'Adding…' : 'Add vehicle'}
          </button>
        </div>
      </div>
    </div>
  );
}

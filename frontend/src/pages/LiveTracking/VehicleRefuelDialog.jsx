import { Clock3, Fuel, RefreshCw, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { formatNum, formatInrCompact, isKnownNumber, timeAgo } from '../../utils/formatters';
import { refuelState } from './refuelState';
import './VehicleRefuelDialog.css';

const reading = (value, unit) => (isKnownNumber(value) ? `${formatNum(value)} ${unit}` : '—');

export default function VehicleRefuelDialog({
  plate,
  advisory,
  loading = false,
  error = null,
  errorInfo = null,
  onRetry,
  onClose,
}) {
  const state = refuelState(advisory, { loading, error });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="vehicle-refuel-dialog">
        <header className="vehicle-refuel-header">
          <div className="vehicle-refuel-icon">
            <Fuel size={24} aria-hidden="true" />
          </div>
          <div className="vehicle-refuel-heading">
            <DialogTitle className="vehicle-refuel-title">Refuel status</DialogTitle>
            <DialogDescription className="vehicle-refuel-plate">{plate}</DialogDescription>
          </div>
          <DialogClose aria-label="Close refuel advice" className="vehicle-refuel-close">
            <X size={20} aria-hidden="true" />
          </DialogClose>
        </header>
        <div className="vehicle-refuel-body">
          {error ? (
            <div className="vehicle-refuel-empty" role="alert">
              <p>{errorInfo?.message || 'Could not load refuel advice.'}</p>
              {errorInfo?.retryable !== false ? (
                <Button variant="outline" onClick={onRetry}>
                  Try again
                </Button>
              ) : null}
            </div>
          ) : loading && !advisory ? (
            <p className="vehicle-refuel-empty" role="status">
              Checking fuel status…
            </p>
          ) : advisory ? (
            <>
              <div className="vehicle-refuel-status" data-refuel-state={state.tone}>
                <Fuel size={20} aria-hidden="true" />
                <span>{state.label}</span>
              </div>
              <dl className="vehicle-refuel-metrics">
                <div>
                  <dt>Fuel remaining</dt>
                  <dd>{reading(advisory.currentFuelL, 'L')}</dd>
                </div>
                <div>
                  <dt>Estimated range</dt>
                  <dd>{reading(advisory.estimatedRangeKm, 'km')}</dd>
                </div>
              </dl>
              <dl className="vehicle-refuel-details">
                <div>
                  <dt>Tank level</dt>
                  <dd>{reading(advisory.pctFull, '%')}</dd>
                </div>
                <div>
                  <dt>To fill tank</dt>
                  <dd>{reading(advisory.litresToFull, 'L')}</dd>
                </div>
                <div>
                  <dt>Estimated fill cost</dt>
                  <dd>
                    {isKnownNumber(advisory.estimatedFillCostInr)
                      ? formatInrCompact(advisory.estimatedFillCostInr)
                      : '—'}
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <p className="vehicle-refuel-empty">
              No refuel advice yet. This truck needs a fuel reading and mileage history.
            </p>
          )}
        </div>
        <footer className="vehicle-refuel-footer">
          <span>
            <Clock3 size={14} aria-hidden="true" />
            {advisory?.lastReadingAt
              ? `Fuel reading ${timeAgo(advisory.lastReadingAt)}`
              : 'Fuel reading unavailable'}
          </span>
          {onRetry ? (
            <Button variant="ghost" size="sm" onClick={onRetry} disabled={loading}>
              <RefreshCw size={14} aria-hidden="true" />
              Refresh
            </Button>
          ) : null}
        </footer>
      </DialogContent>
    </Dialog>
  );
}

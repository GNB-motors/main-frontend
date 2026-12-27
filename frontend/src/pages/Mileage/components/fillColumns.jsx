import StatusChip from '../../../components/ui/StatusChip';
import ToneBadge from '../../../components/redesign/ToneBadge';
import { formatINR, formatKm, formatLitres } from '../../../utils/formatters';
import { humanDateTime } from '../mileageDates';
import { ODOMETER_SOURCE, drawerFromLiveRow } from '../refuelRows';
import { fillExplanation } from '../fillExplanations';
import EstimatedFuelValue from './EstimatedFuelValue';
import FillPumpCell from './FillPumpCell';
import InfoTip from './InfoTip';

/**
 * The fill list's columns. `onOpen` opens a fill, `onName` names its pump (null
 * for viewers who may not), `workspace` is the list inside Diesel & Mileage.
 */
export const fillColumns = (onOpen, onName, workspace) => [
  {
    key: 'truck',
    label: 'Truck',
    render: (r) => (
      <>
        {workspace ? (
          <button
            type="button"
            className="mhub-plate"
            aria-label={`Open fill for ${r.vehicleNo || 'truck'}`}
            onClick={() => onOpen?.(drawerFromLiveRow(r))}
          >
            {r.vehicleNo || '—'}
          </button>
        ) : (
          <span className="mhub-plate">{r.vehicleNo || '—'}</span>
        )}
        <span className="mhub-sub">{r.model || ' '}</span>
      </>
    ),
  },
  {
    key: 'when',
    label: 'When',
    sortKey: 'at',
    sortable: true,
    render: (r) => (r.at ? <span className="num">{humanDateTime(r.at)}</span> : '—'),
  },
  {
    key: 'tank',
    label: 'Sensor',
    align: 'right',
    render: (r) =>
      r.result === 'GAUGE_JUMP' ? (
        <span className="mhub-dim">0 L</span>
      ) : r.sensorLitres != null ? (
        <span className="mhub-litres">{formatLitres(r.sensorLitres, { decimals: 0 })}</span>
      ) : (
        <span className="mhub-dim">—</span>
      ),
  },
  {
    key: 'bill',
    label: 'On bill',
    align: 'right',
    render: (r) =>
      r.slipLitres != null ? (
        <span className="mhub-litres">{formatLitres(r.slipLitres, { decimals: 0 })}</span>
      ) : (
        <span className="mhub-dim">no bill</span>
      ),
  },
  {
    key: 'result',
    label: 'Result',
    render: (r) => (
      <span className="mhub-cell">
        <StatusChip group="refuel" value={r.result} />
        {r.acceptedBy === 'AUTO' && <ToneBadge tone="info">Auto-accepted</ToneBadge>}
        {r.acceptedBy === 'PERSON' && <ToneBadge tone="info">Accepted</ToneBadge>}
        {r.channel === 'WHATSAPP' && <ToneBadge tone="info">WhatsApp</ToneBadge>}
        <InfoTip explanation={fillExplanation(r)} />
      </span>
    ),
  },
  { key: 'pump', label: 'Pump', render: (r) => <FillPumpCell row={r} onName={onName} /> },
  {
    key: 'rate',
    label: 'Rate',
    align: 'right',
    render: (r) =>
      r.rate?.value != null ? (
        <span
          className="num"
          title={r.rate.provenance === 'CALCULATED' ? 'Amount ÷ litres' : 'From bill'}
        >
          {formatINR(r.rate.value, { decimals: 2 })}
          {r.rate.provenance === 'CALCULATED' ? <span className="mhub-sub">calc</span> : null}
        </span>
      ) : r.estimate ? (
        <EstimatedFuelValue value={r.estimate.rate} rate />
      ) : (
        <span className="mhub-dim">—</span>
      ),
  },
  {
    key: 'amount',
    label: 'Amount',
    align: 'right',
    render: (r) =>
      r.estimate ? (
        <EstimatedFuelValue value={r.estimate.amount} />
      ) : (
        <span className="num">{formatINR(r.totalAmount)}</span>
      ),
  },
  {
    key: 'odometer',
    label: 'Odometer',
    align: 'right',
    render: (r) => {
      const src =
        r.odometerSource && r.odometerSource !== 'MANUAL' && r.odometerSource !== 'Typed in'
          ? ODOMETER_SOURCE[r.odometerSource]
          : null;
      return r.odometer != null ? (
        <span className="num">
          {formatKm(r.odometer)}
          {src ? <span className="mhub-sub">{src}</span> : null}
        </span>
      ) : (
        <span className="mhub-dim">—</span>
      );
    },
  },
  {
    key: 'open',
    label: '',
    render: (r) => (
      <button
        type="button"
        className="mhub-open"
        aria-label={`Open fill for ${r.vehicleNo || 'truck'}`}
        onClick={() => onOpen?.(drawerFromLiveRow(r))}
      >
        Open
      </button>
    ),
  },
];

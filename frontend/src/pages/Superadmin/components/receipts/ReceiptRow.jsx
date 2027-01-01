import { Check, Eye, Image as ImageIcon } from 'lucide-react';
import FlagsCell from './FlagsCell';
import ReceiptCell from './ReceiptCell';
import { stateOf } from './receiptState';
import { fmtMoney, fmtLitres } from './receiptFormat';
import { driverCell, odometerCell, stationCell, timeCell, truckCell } from './receiptCells';

const ReceiptRow = ({
  d,
  selectedIds,
  setActiveDrawerId,
  toggleSelectOne,
  setPreviewImage,
  handleSingleApprove,
  rowError = '',
  onRetryRow,
}) => {
  const truck = truckCell(d);
  const veh = truck.text;
  const isSelected = selectedIds.has(d._id);
  const canSelect = d.status === 'READY';
  const state = stateOf(d);

  // A chat row may carry its photo in the photo list instead of one slip URL.
  // Several photos belong together: the drawer shows the whole group.
  const slipUrl = d.fuelImageUrl || d.photos?.[0]?.url || '';
  const canPreview = Boolean(slipUrl) && !(Array.isArray(d.photos) && d.photos.length > 1);

  return (
    <tr
      className={`ra-clickable ${isSelected ? 'is-selected' : ''}`}
      onClick={() => setActiveDrawerId(d._id)}
    >
      {/* Checkbox */}
      <td className="ra-table__td-select" data-label="Select" onClick={(e) => e.stopPropagation()}>
        {canSelect ? (
          <input
            type="checkbox"
            className="ra-checkbox"
            checked={isSelected}
            onChange={(e) => toggleSelectOne(d._id, e)}
            aria-label={`Select receipt for ${veh}`}
          />
        ) : (
          <span className="ra-checkbox-placeholder" />
        )}
      </td>

      <td data-label="Truck">
        <ReceiptCell label="Truck" cell={truck} className="rv-cell--truck">
          {truck.tag && (
            <span className={`ra-chip ra-chip--${truck.tag.tone}`}>{truck.tag.text}</span>
          )}
        </ReceiptCell>
      </td>

      <td data-label="Fill time">
        <ReceiptCell label="Fill time" cell={timeCell(d)} />
      </td>

      <td className="ra-right rv-number" data-label="Litres">
        {fmtLitres(d.litres)}
      </td>

      <td className="ra-right rv-number" data-label="Amount">
        {fmtMoney(d.amount)}
      </td>

      <td className="ra-right" data-label="Odometer">
        <ReceiptCell label="Odometer" cell={odometerCell(d)} className="rv-number" />
      </td>

      <td data-label="Station">
        <ReceiptCell label="Station" cell={stationCell(d)} />
      </td>

      <td data-label="Driver">
        <ReceiptCell label="Driver" cell={driverCell(d)} />
      </td>

      <td data-label="To check">
        <FlagsCell row={d} />
      </td>

      <td data-label="Status">
        <span className={`ra-badge ${state.badge}`}>
          <span className="ra-badge__dot" />
          {state.label}
        </span>
      </td>

      {/* Row Actions */}
      <td className="ra-center" data-label="Actions" onClick={(e) => e.stopPropagation()}>
        <div className="ra-row-actions">
          {canPreview && (
            <button
              type="button"
              className="ra-action-icon-btn"
              onClick={() => setPreviewImage({ url: slipUrl, title: `Fuel Slip · ${veh}` })}
              title="See the photo"
              aria-label={`See the photo of ${veh}`}
            >
              <ImageIcon size={14} />
            </button>
          )}
          {d.status === 'READY' && (
            <button
              type="button"
              className="ra-action-icon-btn ra-action-icon-btn--approve"
              onClick={(e) => handleSingleApprove(d._id, veh, e)}
              title="Quick Approve to Fuel Ledger"
            >
              <Check size={14} />
            </button>
          )}
          <button
            type="button"
            className="ra-action-icon-btn"
            onClick={() => setActiveDrawerId(d._id)}
            title="Open Review Drawer"
          >
            <Eye size={14} />
          </button>
        </div>
        {/* A refused action belongs to this row: the words sit next to it. */}
        {rowError && (
          <div className="ra-row-error" role="alert">
            <span className="ra-row-error__text">{rowError}</span>
            {onRetryRow && (
              <button
                type="button"
                className="ra-row-error__retry"
                onClick={(e) => onRetryRow(d._id, e)}
              >
                Retry
              </button>
            )}
          </div>
        )}
      </td>
    </tr>
  );
};

export default ReceiptRow;

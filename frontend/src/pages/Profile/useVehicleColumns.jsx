/* eslint-disable react-refresh/only-export-components */
// DataTable column definitions for the Vehicles page.
// Extracted from VehiclesPage.jsx (WS0.7) to keep the page under the file-size rule;
// cell markup preserved byte-identically.
import { Link, useNavigate } from 'react-router-dom';
import { Eye, Pencil, Plug, Trash2, ToggleRight, Unplug } from 'lucide-react';
import { describeFleetEdgeAccount } from './vehicleList.js';
import '../../components/FleetLink.css';
import { manufacturerLabel } from './vehicleManufacturerOptions.js';
import { gapText, sourceCell } from '../MileageRollup/mileageRollupView.js';

const mileageBadgeStyle = {
  display: 'inline-flex',
  alignItems: 'baseline',
  gap: 1,
  padding: '2px 8px',
  borderRadius: 999,
  border: '1px solid var(--ds-line)',
  background: 'var(--ds-sunk)',
  cursor: 'pointer',
};

/**
 * VehicleInlineActions
 * Renders three icon buttons directly in the Actions column:
 *   👁  View profile  |  ✏️  Edit  |  🗑  Delete
 * For deactivated vehicles the edit/delete pair is replaced with "Mark as active".
 */
function VehicleInlineActions({ vehicle, isSubmitting, onEdit, onDelete, onActivateHere }) {
  const navigate = useNavigate();
  const isDeactivatedHere = vehicle?.branchStatus === 'DEACTIVATED';

  const handleView = (e) => {
    e.stopPropagation();
    navigate(`/vehicles/${encodeURIComponent(vehicle.registration_no)}`);
  };

  const handleEdit = (e) => {
    e.stopPropagation();
    onEdit(vehicle);
  };

  const handleDelete = (e) => {
    e.stopPropagation();
    onDelete(vehicle);
  };

  const handleActivate = (e) => {
    e.stopPropagation();
    onActivateHere(vehicle);
  };

  return (
    <div className="vehicle-inline-actions">
      {/* View profile — always available */}
      <button
        className="vehicle-inline-btn vehicle-inline-btn--view"
        onClick={handleView}
        disabled={isSubmitting}
        title="View profile"
        type="button"
      >
        <Eye size={16} />
      </button>

      {isDeactivatedHere ? (
        /* Deactivated vehicle: only action is to re-activate */
        <button
          className="vehicle-inline-btn vehicle-inline-btn--activate"
          onClick={handleActivate}
          disabled={isSubmitting}
          title="Mark as active"
          type="button"
        >
          <ToggleRight size={16} />
        </button>
      ) : (
        <>
          <button
            className="vehicle-inline-btn vehicle-inline-btn--edit"
            onClick={handleEdit}
            disabled={isSubmitting}
            title="Edit vehicle"
            type="button"
          >
            <Pencil size={16} />
          </button>
          <button
            className="vehicle-inline-btn vehicle-inline-btn--delete"
            onClick={handleDelete}
            disabled={isSubmitting}
            title="Delete vehicle"
            type="button"
          >
            <Trash2 size={16} />
          </button>
        </>
      )}
    </div>
  );
}

export function useVehicleColumns({
  accountMap,
  manufacturers,
  linkIndex,
  linkLoading = false,
  onReconnect,
  isSubmitting,
  onEdit,
  onDelete,
  onActivateHere,
}) {
  return [
    {
      key: 'registration_no',
      label: 'Vehicle No',
      render: (vehicle) => (
        <>
          {/* The registration is the way into the vehicle's 360 page. The row
              itself still opens the edit form, so stop propagation here. */}
          <Link
            to={`/vehicles/${encodeURIComponent(vehicle.registration_no)}`}
            onClick={(e) => e.stopPropagation()}
            style={{ fontWeight: 600, color: 'var(--gnb-400)' }}
            title={`Open ${vehicle.registration_no} profile`}
          >
            {vehicle.registration_no}
          </Link>
          {vehicle.branchStatus === 'DEACTIVATED' && (
            <span
              className="vehicle-badge"
              title="Moved to another location — deactivated here"
              style={{
                marginLeft: 8,
                background: '#fef3c7',
                color: '#92400e',
                border: '1px solid #fde68a',
              }}
            >
              Deactivated
            </span>
          )}
        </>
      ),
    },
    {
      key: 'manufacturer',
      label: 'Manufacturer',
      render: (vehicle) =>
        vehicle.manufacturer && vehicle.manufacturer !== 'UNKNOWN' ? (
          <span
            className={`vehicle-badge manufacturer-${vehicle.manufacturer?.toLowerCase().replace(/\s+/g, '-')}`}
          >
            {manufacturerLabel(vehicle.manufacturer, manufacturers)}
          </span>
        ) : (
          <span className="vehicle-badge vehicle-badge-unknown">Unclassified</span>
        ),
    },
    { key: 'model', label: 'Model', render: (vehicle) => vehicle.model || 'N/A' },
    {
      key: 'vehicleCategory',
      label: 'Category',
      render: (vehicle) =>
        vehicle.vehicleCategory && vehicle.vehicleCategory !== 'UNKNOWN' ? (
          <span className={`vehicle-badge category-${vehicle.vehicleCategory?.toLowerCase()}`}>
            {vehicle.vehicleCategory}
          </span>
        ) : (
          <span className="vehicle-badge vehicle-badge-unknown">—</span>
        ),
    },
    {
      key: 'chassis_number',
      label: 'Chassis No',
      render: (vehicle) => (
        <span style={{ fontFamily: 'monospace', fontSize: '12px' }}>
          {vehicle.chassis_number || 'N/A'}
        </span>
      ),
    },
    {
      key: 'fleetEdgeAccountId',
      label: 'Account',
      render: (vehicle) => {
        const acct = describeFleetEdgeAccount(vehicle, accountMap, linkIndex);
        if (!acct.tagged) {
          return (
            <span style={{ fontStyle: 'italic', color: '#aaa', fontSize: 12 }}>Not assigned</span>
          );
        }
        // The account's link state on every row; a Reconnect action while the
        // truck's data is paused (or about to be).
        let linkChip = null;
        if (acct.link) {
          const Icon = acct.link.needsAction ? Unplug : Plug;
          linkChip = (
            <button
              type="button"
              className={`fleet-link-chip fleet-link-chip--${acct.link.tone}`}
              title={
                acct.link.needsAction
                  ? 'See how to reconnect this account'
                  : 'Account connection details'
              }
              onClick={(e) => {
                e.stopPropagation();
                onReconnect?.(acct.link.accountId);
              }}
            >
              <Icon size={11} aria-hidden="true" />
              {acct.link.needsAction ? `${acct.link.label} · Reconnect` : acct.link.label}
            </button>
          );
        } else if (acct.isAuthFailed) {
          linkChip = (
            <span className="fleet-link-chip fleet-link-chip--crit">
              <Unplug size={11} aria-hidden="true" />
              Login failed
            </span>
          );
        } else if (accountMap[String(vehicle.fleetEdgeAccountId)]?.source === 'IALERT_PORTAL') {
          linkChip = null;
        } else if (linkLoading) {
          linkChip = (
            <span className="fleet-link-chip fleet-link-chip--info">
              <Plug size={11} aria-hidden="true" />
              Checking…
            </span>
          );
        } else {
          // No link verdict for this account (disabled, or the check is
          // unavailable): treat it as not connected rather than show nothing.
          linkChip = (
            <button
              type="button"
              className="fleet-link-chip fleet-link-chip--crit"
              title="See how to connect this account"
              onClick={(e) => {
                e.stopPropagation();
                onReconnect?.(vehicle.fleetEdgeAccountId);
              }}
            >
              <Unplug size={11} aria-hidden="true" />
              Not connected
            </button>
          );
        }
        const badge = (
          <span
            title={acct.tip}
            className="vehicle-badge"
            style={{
              background: acct.isDisabled ? '#fef3c7' : '#eff6ff',
              color: acct.isDisabled ? '#92400e' : '#1d4ed8',
              border: `1px solid ${acct.isDisabled ? '#fde68a' : '#bfdbfe'}`,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {acct.isDisabled && (
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#f59e0b',
                  display: 'inline-block',
                }}
                title="Source account disabled"
              />
            )}
            {acct.label}
          </span>
        );
        if (!linkChip) return badge;
        return (
          <span
            style={{
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: 4,
            }}
          >
            {badge}
            {linkChip}
          </span>
        );
      },
    },
    {
      key: 'missingDocTypes',
      label: 'Documents',
      render: (vehicle) => {
        const missing = vehicle.missingDocTypes || [];
        if (missing.length === 0) {
          return <span style={{ fontStyle: 'italic', color: '#aaa', fontSize: 12 }}>complete</span>;
        }
        return (
          <span
            className="vehicle-badge"
            title={`Missing: ${missing.join(', ')}`}
            style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' }}
          >
            {missing.length} doc{missing.length === 1 ? '' : 's'} missing
          </span>
        );
      },
    },
    {
      // The ONE fleet-mileage rollup (plan item 10, task C2). This column read
      // `vehicle.averageMileage`, a field GET /api/vehicles never returned, and
      // then coloured the result against fixed 4.0/3.5 km/L bands — so it showed
      // an em-dash forever. It now reads the rollup block the list ships, and
      // shows the tile feed and the nightly reconciliation as the two separate
      // measurements they are. No colour band: a good/bad cut-off is not the
      // truck's own history.
      key: 'mileage',
      label: 'Avg Mileage',
      render: (vehicle) => {
        const rollup = vehicle.mileage;
        if (!rollup) {
          return (
            <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: 12 }} title="No measured day in the rollup window">
              —
            </span>
          );
        }
        const ours = sourceCell(rollup.ours);
        const truth = sourceCell(rollup.truth);
        const gap = gapText(rollup.gap);
        return (
          <Link
            to={`/mileage-rollup?days=30`}
            onClick={(e) => e.stopPropagation()}
            title={
              gap
                ? `Tile feed minus reconciliation: ${gap}`
                : rollup.only
                  ? `Only ${rollup.only === 'OURS' ? 'the tile feed' : 'the reconciliation'} has a rate here`
                  : 'Below the fleet gate — no rate published'
            }
            style={{ textDecoration: 'none' }}
          >
            <span className="vehicle-badge" style={mileageBadgeStyle}>
              <span style={{ fontFamily: 'monospace', fontWeight: 600, fontSize: 12 }}>
                {ours.value}
              </span>
              <span style={{ color: 'var(--ds-ink3)', fontSize: 11 }}> / </span>
              <span style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--ds-ink2)' }}>
                {truth.value}
              </span>
            </span>
            <span style={{ display: 'block', fontSize: 10, color: 'var(--ds-ink3)' }}>
              {gap ? gap : rollup.only ? `${rollup.only} only` : 'no rate yet'}
            </span>
          </Link>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      render: (vehicle) => (
        <VehicleInlineActions
          vehicle={vehicle}
          isSubmitting={isSubmitting}
          onEdit={onEdit}
          onDelete={onDelete}
          onActivateHere={onActivateHere}
        />
      ),
    },
  ];
}

import { DOC_COLS } from './vehicleDashboardLogic';
import { DocBadge, DriverCell, TruckStatusBadge } from './vehicleDashboardCells';
import { LICENCE_COL } from '../Compliance/truckStatus';

/**
 * The columns of the Vehicles tab: the truck, whether it is OK, its driver with the licence,
 * then the seven papers. Without the right to see employees, the driver and the licence are
 * left out. Everything else about a truck is in the side panel, on click.
 */
export function buildVehicleDashboardColumns({
  onSelectVehicle,
  onSelectDoc,
  selectedVehicleId = null,
  selectedDocKey = null,
  withDrivers = false,
}) {
  const columns = [
    {
      key: 'vehicle',
      label: 'Vehicle Number',
      render: (row) => {
        const isVehicleSelected = selectedVehicleId === row._id && !selectedDocKey;
        return (
          <div
            className={`v-dash-vehicle-cell${isVehicleSelected ? ' v-dash-vehicle-cell--active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelectVehicle?.(row);
            }}
            title="Click to view all documents"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectVehicle?.(row);
              }
            }}
          >
            <div className="v-dash-reg-text">{row.registrationNumber}</div>
            <div className="v-dash-model-text">
              {[row.manufacturer, row.model].filter(Boolean).join(' · ') || 'Commercial Vehicle'}
            </div>
            {row.chassisNumber && (
              <div className="v-dash-chassis-inline" title={`Chassis: ${row.chassisNumber}`}>
                {row.chassisNumber}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <TruckStatusBadge compliance={row.compliance} withDrivers={withDrivers} />,
    },
  ];

  if (withDrivers) {
    columns.push(
      {
        key: 'driver',
        label: 'Driver',
        render: (row) => <DriverCell driver={row.driver} />,
      },
      {
        key: LICENCE_COL.key,
        label: LICENCE_COL.label,
        // The licence belongs to the driver, so it opens the truck, where the driver is shown.
        render: (row) => (
          <DocBadge
            docEntry={row.documents?.[LICENCE_COL.key]}
            onClick={() => onSelectVehicle?.(row)}
          />
        ),
      },
    );
  }

  DOC_COLS.forEach(({ key, label }) => {
    columns.push({
      key,
      label,
      render: (row) => (
        <DocBadge
          docEntry={row.documents?.[key]}
          onClick={(e) => {
            e?.stopPropagation?.();
            onSelectDoc?.(row, key, row.documents?.[key]);
          }}
          isSelected={selectedVehicleId === row._id && selectedDocKey === key}
        />
      ),
    });
  });

  return columns;
}

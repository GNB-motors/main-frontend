import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { buildVehicleDashboardColumns } from './vehicleDashboardColumns';
import { DOC_COLS } from './vehicleDashboardLogic';

describe('buildVehicleDashboardColumns', () => {
  const dummyRow = {
    _id: 'veh-1',
    registrationNumber: 'WB25R9540',
    manufacturer: 'TATA',
    model: '4928.S',
    chassisNumber: 'MAT12345',
    ownerName: 'ADITYA SHARMA',
    documents: {
      RC: { uploaded: true, expiryDate: '2030-01-01' },
      INSURANCE: { uploaded: false },
    },
    driver: { id: 'd1', name: 'Test Driver' },
    compliance: { key: 'UNKNOWN', label: 'Incomplete', tone: 'missing', reasons: ['Permit: x'] },
  };

  it('shows the driver and the licence only to somebody who may see employees', () => {
    const papers = DOC_COLS.map((col) => col.key);
    const keys = (withDrivers) =>
      buildVehicleDashboardColumns({ withDrivers }).map((col) => col.key);
    expect(keys(false)).toEqual(['vehicle', 'status', ...papers]);
    expect(keys(true)).toEqual(['vehicle', 'status', 'driver', 'LICENCE', ...papers]);
  });

  it('says what is wrong with the truck in the status cell', () => {
    const cols = buildVehicleDashboardColumns({ withDrivers: false });
    render(<div>{cols.find((c) => c.key === 'status').render(dummyRow)}</div>);
    expect(
      screen.getByRole('button', {
        name: "Incomplete. Permit: x. The driver's licence is not part of this",
      }),
    ).toBeInTheDocument();
  });

  it('invokes onSelectVehicle when clicking the vehicle number cell', () => {
    const onSelectVehicle = vi.fn();
    const cols = buildVehicleDashboardColumns({
      onSelectVehicle,
      onSelectDoc: vi.fn(),
    });

    const vehicleCol = cols.find((c) => c.key === 'vehicle');
    render(<div>{vehicleCol.render(dummyRow)}</div>);

    const vehicleCell = screen.getByText('WB25R9540');
    fireEvent.click(vehicleCell);
    expect(onSelectVehicle).toHaveBeenCalledWith(dummyRow);
  });

  it('invokes onSelectDoc when clicking a document badge cell', () => {
    const onSelectDoc = vi.fn();
    const cols = buildVehicleDashboardColumns({
      onSelectVehicle: vi.fn(),
      onSelectDoc,
    });

    const rcCol = cols.find((c) => c.key === 'RC');
    render(<div>{rcCol.render(dummyRow)}</div>);

    const badge = screen.getByRole('button');
    fireEvent.click(badge);
    expect(onSelectDoc).toHaveBeenCalledWith(dummyRow, 'RC', dummyRow.documents.RC);
  });
});

import { changeField } from '@/test/changeField';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import VehicleDashboardPage from './VehicleDashboardPage.jsx';
import { toast } from 'react-toastify';
import { ComplianceService } from '@/services/ComplianceService';
import { VehicleService } from './VehicleService.js';

vi.mock('./VehicleService.js', () => ({
  VehicleService: {
    getFleetDashboard: vi.fn(),
    getVehicleDocuments: vi.fn(),
  },
}));

vi.mock('@/services/ComplianceService', () => ({
  ComplianceService: { listTruckDrivers: vi.fn(), savePaperDate: vi.fn() },
}));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('../../utils/session.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, getToken: () => 'mock-token' };
});

describe('VehicleDashboardPage — state chips and document select', () => {
  it('opens expiring documents for the Digest week, including the end day and excluding later documents', async () => {
    VehicleService.getFleetDashboard.mockResolvedValue([
      {
        _id: 'inside',
        registrationNumber: 'IN-RANGE',
        documents: { FITNESS: { uploaded: true, expiryDate: '2026-11-11T18:29:59.999Z' } },
      },
      {
        _id: 'outside',
        registrationNumber: 'OUT-OF-RANGE',
        documents: { FITNESS: { uploaded: true, expiryDate: '2026-11-11T18:30:00.000Z' } },
      },
      { _id: 'missing', registrationNumber: 'NO-EXPIRY', documents: {} },
    ]);
    render(
      <MemoryRouter
        initialEntries={['/compliance?docFilter=EXPIRING_SOON&from=2026-11-04&to=2026-11-11']}
      >
        <VehicleDashboardPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText('IN-RANGE')).toBeInTheDocument();
    expect(screen.queryByText('OUT-OF-RANGE')).not.toBeInTheDocument();
    expect(screen.queryByText('NO-EXPIRY')).not.toBeInTheDocument();
  });
  const mockVehicles = [
    {
      _id: 'veh-1',
      registrationNumber: 'UP14BT1001',
      model: 'Tata Prima',
      documents: {
        // Expired document
        RC: { uploaded: true, expiryDate: '2020-01-01' },
      },
    },
    {
      _id: 'veh-2',
      registrationNumber: 'UP14BT2002',
      model: 'Ashok Leyland',
      documents: {
        // Expiring soon (10 days in future)
        FITNESS: {
          uploaded: true,
          expiryDate: new Date(Date.now() + 10 * 86400000).toISOString(),
        },
      },
    },
    {
      _id: 'veh-3',
      registrationNumber: 'UP14BT3003',
      model: 'BharatBenz',
      documents: {
        // Healthy document (100 days in future)
        INSURANCE: {
          uploaded: true,
          expiryDate: new Date(Date.now() + 100 * 86400000).toISOString(),
        },
      },
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    VehicleService.getFleetDashboard.mockResolvedValue(mockVehicles);
  });

  const chip = (name) => screen.getByRole('button', { name });
  const open = async (path = '/compliance') => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <VehicleDashboardPage />
      </MemoryRouter>,
    );
    await screen.findByText('UP14BT1001');
  };

  it('says on every chip how many vehicles it lists', async () => {
    await open();
    expect(chip('All 3')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Expired 1')).toBeInTheDocument();
    expect(chip('Expiring in 30 days 1')).toBeInTheDocument();
    expect(chip('Missing 3')).toBeInTheDocument();
    expect(chip('To check 0')).toBeInTheDocument();
  });

  it('lists what the chip says, and Clear Filter brings all back', async () => {
    await open();
    fireEvent.click(chip('Expiring in 30 days 1'));
    expect(screen.getByText('UP14BT2002')).toBeInTheDocument();
    expect(screen.queryByText('UP14BT1001')).toBeNull();
    expect(screen.queryByText('UP14BT3003')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Clear Filter/i }));
    expect(screen.getByText('UP14BT1001')).toBeInTheDocument();
    expect(screen.getByText('UP14BT3003')).toBeInTheDocument();
  });

  it('combines one document with any state, and counts for that document', async () => {
    await open();
    changeField(screen.getByLabelText('Document:'), { target: { value: 'RC' } });
    // One truck has an RC (expired), so two miss it.
    expect(chip('Missing 2')).toBeInTheDocument();
    fireEvent.click(chip('Missing 2'));
    expect(screen.queryByText('UP14BT1001')).toBeNull();
    expect(screen.getByText('UP14BT2002')).toBeInTheDocument();
    expect(screen.getByText('UP14BT3003')).toBeInTheDocument();
  });

  it('opens the saved links of the old filter', async () => {
    await open('/compliance?docFilter=EXPIRED_RC');
    expect(chip('Expired 1')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('UP14BT2002')).toBeNull();
  });

  it('lets a figure set the same filter as its chip', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: /^Expired 1 document$/ }));
    expect(chip('Expired 1')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('UP14BT2002')).toBeNull();
  });

  it('searches the loaded fleet, clears both search and compliance with Show all vehicles, and resets the selected panel', async () => {
    render(
      <MemoryRouter>
        <VehicleDashboardPage />
      </MemoryRouter>,
    );
    await screen.findByText('UP14BT1001');
    fireEvent.click(screen.getByText('UP14BT1001'));
    expect(
      screen.getByRole('complementary', { name: 'Vehicle overview panel' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expired 1' }));
    await waitFor(() =>
      expect(screen.queryByRole('complementary', { name: 'Vehicle overview panel' })).toBeNull(),
    );
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '2002' } });
    expect(screen.queryByText('UP14BT1001')).not.toBeInTheDocument();
    expect(screen.queryByText('UP14BT2002')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Clear search' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Show all vehicles' }));
    expect(screen.getByRole('searchbox')).toHaveValue('');
    for (const reg of ['UP14BT1001', 'UP14BT2002', 'UP14BT3003'])
      expect(screen.getByText(reg)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '2002' } });
    expect(screen.getByText('UP14BT2002')).toBeInTheDocument();
    expect(screen.queryByText('UP14BT1001')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByText('UP14BT1001')).toBeInTheDocument();
    expect(VehicleService.getFleetDashboard).toHaveBeenCalledTimes(1);
  });

  it('shows actual expiry dates and resets document detail even when the selected vehicle still matches the new filter', async () => {
    render(
      <MemoryRouter>
        <VehicleDashboardPage />
      </MemoryRouter>,
    );
    const vehicle = await screen.findByText('UP14BT1001');
    const row = vehicle.closest('tr');
    const expiry = within(row).getByRole('button', { name: /^01 Jan 2020/ });
    expect(expiry).not.toHaveTextContent(/days|d left/);
    fireEvent.click(expiry);
    expect(
      screen.getByRole('complementary', { name: 'Document detail panel' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expired 1' }));
    expect(screen.getByText('UP14BT1001')).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByRole('complementary', { name: 'Document detail panel' }),
      ).not.toBeInTheDocument(),
    );
  });
});

describe('VehicleDashboardPage — drivers, licences and the truck status', () => {
  const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString();
  const allPapers = Object.fromEntries(
    ['RC', 'INSURANCE', 'PERMIT', 'ROAD_TAX', 'FITNESS', 'PUCC'].map((key) => [
      key,
      { uploaded: true, expiryDate: inDays(200) },
    ]),
  );
  const truck = (id) => ({ _id: id, registrationNumber: id.toUpperCase(), documents: allPapers });
  const link = (vehicleId, days) => ({
    vehicleId,
    driver: { id: `driver-${vehicleId}`, name: `Driver of ${vehicleId}` },
    licence: { uploaded: false, expiryDate: inDays(days) },
  });
  const open = async () => {
    render(
      <MemoryRouter initialEntries={['/compliance']}>
        <VehicleDashboardPage withDrivers />
      </MemoryRouter>,
    );
    return (await screen.findByText('TRUCK-1')).closest('tr');
  };

  beforeEach(() => {
    vi.clearAllMocks();
    VehicleService.getFleetDashboard.mockResolvedValue([
      truck('truck-1'),
      truck('truck-2'),
      truck('truck-3'),
    ]);
    VehicleService.getVehicleDocuments.mockResolvedValue([]);
    ComplianceService.listTruckDrivers.mockResolvedValue([
      link('truck-1', 300),
      link('truck-2', -3),
    ]);
  });

  it('calls a truck OK only with a valid licence, and counts the trucks without a driver', async () => {
    const first = await open();
    expect(within(first).getByRole('button', { name: /^OK\./ })).toBeInTheDocument();
    expect(within(first).getByText('Driver of truck-1')).toBeInTheDocument();
    const second = screen.getByText('TRUCK-2').closest('tr');
    expect(
      within(second).getByRole('button', { name: /^Expired\. Licence expired on/ }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'OK 1' }));
    expect(screen.queryByText('TRUCK-2')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'No driver 1' }));
    expect(screen.getByText('TRUCK-3')).toBeInTheDocument();
    expect(screen.queryByText('TRUCK-1')).toBeNull();
  });

  it('never calls a truck OK when the licences did not load', async () => {
    ComplianceService.listTruckDrivers.mockRejectedValue(new Error('offline'));
    await open();
    expect(toast.error).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'OK 0' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'No driver 0' })).toBeInTheDocument();
  });

  it('puts a saved date on the row without loading the fleet again', async () => {
    ComplianceService.savePaperDate.mockResolvedValue({
      id: 'p1',
      hasPhoto: true,
      expiryDate: inDays(-1),
      expirySource: 'TYPED',
    });
    const row = await open();
    fireEvent.click(within(row).getByText('TRUCK-1'));
    fireEvent.click(screen.getByText('Fitness Certificate'));
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    fireEvent.change(screen.getByLabelText('Fitness is valid till'), {
      target: { value: '2026-01-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await within(row).findByRole('button', { name: /^Expired\. Fitness expired on/ }),
    ).toBeInTheDocument();
    expect(VehicleService.getFleetDashboard).toHaveBeenCalledTimes(1);
  });
});

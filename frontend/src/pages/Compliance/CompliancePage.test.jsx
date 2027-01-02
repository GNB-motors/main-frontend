import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CompliancePage from './CompliancePage';
import { ComplianceService } from '@/services/ComplianceService';
import { PaperFilesService } from '@/services/PaperFilesService';
import { VehicleService } from '../Profile/VehicleService.js';

const access = vi.hoisted(() => ({ canAccess: vi.fn() }));
vi.mock('@/contexts/FeatureFlagsContext', () => ({ useFeatureFlags: () => access }));
vi.mock('../Profile/VehicleService.js', () => ({
  VehicleService: { getFleetDashboard: vi.fn(), getVehicleDocuments: vi.fn() },
}));
vi.mock('@/services/PaperFilesService', () => ({
  PaperFilesService: { listEmployeePapers: vi.fn(), employeePaperLink: vi.fn() },
}));

vi.mock('@/services/ComplianceService', () => ({
  ComplianceService: { listTruckDrivers: vi.fn(), getLicence: vi.fn(), saveLicence: vi.fn() },
}));

const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString();
const EMPLOYEES = {
  data: [
    {
      id: 'e1',
      name: 'Test Driver',
      branchName: 'Main yard',
      documents: {
        DRIVER_LICENSE: { id: 'p1', uploaded: true, expiryDate: inDays(-10), ocrStatus: 'ERROR' },
        AADHAAR: { id: 'p2', uploaded: true, readAutomatically: true, numberEnding: '1234' },
      },
    },
    { id: 'e2', name: 'Test Helper', role: 'DRIVER', documents: {} },
    { id: 'e3', name: 'Test Accountant', role: 'MANAGER', documents: {} },
  ],
  meta: { total: 3, shown: 3 },
};
const open = (path = '/compliance') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <CompliancePage />
    </MemoryRouter>,
  );

describe('CompliancePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.canAccess.mockReturnValue(true);
    VehicleService.getFleetDashboard.mockResolvedValue([]);
    PaperFilesService.listEmployeePapers.mockResolvedValue(EMPLOYEES);
    ComplianceService.listTruckDrivers.mockResolvedValue([]);
  });

  const mayUse = (...features) =>
    access.canAccess.mockImplementation((key) => features.includes(key));

  it('shows the trucks alone to somebody who does not manage employees', async () => {
    mayUse('vehicles');
    open('/compliance?tab=employees');
    expect(await screen.findByRole('searchbox', { name: /vehicle/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(PaperFilesService.listEmployeePapers).not.toHaveBeenCalled();
    expect(ComplianceService.listTruckDrivers).not.toHaveBeenCalled();
  });

  it('shows the employees alone to somebody who does not manage trucks', async () => {
    mayUse('drivers');
    open('/compliance');
    expect(await screen.findByText('Test Driver')).toBeInTheDocument();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(VehicleService.getFleetDashboard).not.toHaveBeenCalled();
  });

  it('switches to the employees and leaves the filter of the vehicles behind', async () => {
    open('/compliance?docFilter=EXPIRED_PUCC');
    fireEvent.click(await screen.findByRole('tab', { name: 'Employees' }));
    expect(await screen.findByText('Test Driver')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All 3' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('filters employees by state and document', async () => {
    open('/compliance?tab=employees&docFilter=MISSING_DRIVER_LICENSE');
    expect(await screen.findByText('Test Helper')).toBeInTheDocument();
    expect(screen.queryByText('Test Driver')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Expired 1' }));
    expect(await screen.findByText('Test Driver')).toBeInTheDocument();
    expect(screen.queryByText('Test Helper')).toBeNull();
  });

  it('asks for a file only when somebody opens it, and shows only the end of a number', async () => {
    PaperFilesService.employeePaperLink.mockResolvedValue({
      url: 'https://files.example/p2',
      fileName: 'Test-Driver_AADHAAR_a1b2.pdf',
      mimeType: 'application/pdf',
    });
    open('/compliance?tab=employees');
    fireEvent.click(await screen.findByText('Test Driver'));
    const paper = screen.getByRole('region', { name: 'Aadhaar card' });
    expect(within(paper).getByText('Read automatically')).toBeInTheDocument();
    expect(within(paper).getByText('Number ends in 1234')).toBeInTheDocument();
    expect(PaperFilesService.employeePaperLink).not.toHaveBeenCalled();

    fireEvent.click(within(paper).getByRole('button', { name: 'View' }));
    expect(await screen.findByTitle('Enlarged PDF document')).toHaveAttribute(
      'src',
      'https://files.example/p2',
    );
    expect(PaperFilesService.employeePaperLink).toHaveBeenCalledWith('p2', { inline: true });
  });

  it('offers another try when the list does not load', async () => {
    PaperFilesService.listEmployeePapers.mockRejectedValueOnce(new Error('offline'));
    open('/compliance?tab=employees');
    fireEvent.click(await screen.findByRole('button', { name: /try again|retry/i }));
    await waitFor(() => expect(screen.getByText('Test Driver')).toBeInTheDocument());
  });

  it('does not miss a licence of somebody who is not a driver', async () => {
    open('/compliance?tab=employees&docFilter=MISSING_DRIVER_LICENSE');
    expect(await screen.findByText('Test Helper')).toBeInTheDocument();
    expect(screen.queryByText('Test Accountant')).toBeNull();
  });

  it('opens the employee a truck points to', async () => {
    open('/compliance?tab=employees&employee=e1');
    expect(await screen.findByRole('heading', { name: 'Test Driver' })).toBeInTheDocument();
  });

  it('asks for the full licence only to edit it, and sends only what changed', async () => {
    ComplianceService.getLicence.mockResolvedValue({
      id: 'e1',
      licenseNumber: 'XX0020200000001',
      dateOfBirth: '1990-01-14T18:30:00.000Z',
      expiryDate: null,
    });
    ComplianceService.saveLicence.mockResolvedValue({ id: 'e1' });
    open('/compliance?tab=employees&employee=e1');
    const licence = await screen.findByRole('region', { name: 'Driving licence' });
    expect(ComplianceService.getLicence).not.toHaveBeenCalled();
    fireEvent.click(within(licence).getByRole('button', { name: 'Number and dates' }));
    expect(await within(licence).findByLabelText('Licence number')).toHaveValue('XX0020200000001');
    expect(within(licence).getByLabelText('Date of birth')).toHaveValue('1990-01-15');
    fireEvent.change(within(licence).getByLabelText('Valid till (transport)'), {
      target: { value: '2029-06-30' },
    });
    fireEvent.click(within(licence).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(ComplianceService.saveLicence).toHaveBeenCalledWith('e1', {
        licenseExpiryDate: '2029-06-30',
      }),
    );
    await waitFor(() => expect(PaperFilesService.listEmployeePapers).toHaveBeenCalledTimes(2));
  });
});

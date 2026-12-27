import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DocumentsPage from './DocumentsPage';
import { PaperFilesService } from '@/services/PaperFilesService';
import { VehicleService } from './VehicleService.js';

const access = vi.hoisted(() => ({ canAccess: vi.fn() }));
vi.mock('@/contexts/FeatureFlagsContext', () => ({ useFeatureFlags: () => access }));
vi.mock('./VehicleService.js', () => ({
  VehicleService: { getFleetDashboard: vi.fn(), getVehicleDocuments: vi.fn() },
}));
vi.mock('@/services/PaperFilesService', () => ({
  PaperFilesService: { listEmployeePapers: vi.fn(), employeePaperLink: vi.fn() },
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
    { id: 'e2', name: 'Test Helper', documents: {} },
  ],
  meta: { total: 2, shown: 2 },
};
const open = (path = '/vehicles/dashboard') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <DocumentsPage />
    </MemoryRouter>,
  );

describe('DocumentsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.canAccess.mockReturnValue(true);
    VehicleService.getFleetDashboard.mockResolvedValue([]);
    PaperFilesService.listEmployeePapers.mockResolvedValue(EMPLOYEES);
  });

  it('shows the vehicle papers alone to somebody who does not manage employees', async () => {
    access.canAccess.mockReturnValue(false);
    open('/vehicles/dashboard?tab=employees');
    expect(await screen.findByRole('heading', { name: 'Vehicle Documents' })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(PaperFilesService.listEmployeePapers).not.toHaveBeenCalled();
  });

  it('switches to the employees and leaves the filter of the vehicles behind', async () => {
    open('/vehicles/dashboard?docFilter=EXPIRED_PUCC');
    fireEvent.click(await screen.findByRole('tab', { name: 'Employees' }));
    expect(await screen.findByText('Test Driver')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All 2' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('filters employees by state and document', async () => {
    open('/vehicles/dashboard?tab=employees&docFilter=MISSING_DRIVER_LICENSE');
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
    open('/vehicles/dashboard?tab=employees');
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
    open('/vehicles/dashboard?tab=employees');
    fireEvent.click(await screen.findByRole('button', { name: /try again|retry/i }));
    await waitFor(() => expect(screen.getByText('Test Driver')).toBeInTheDocument());
  });
});

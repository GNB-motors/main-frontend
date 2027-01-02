import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import AddDriverPage from './AddDriverPage.jsx';
import { DriverService } from './DriverService.js';
import Assignments from '../../services/DriverVehicleAssignmentService';
import { ComplianceService } from '../../services/ComplianceService';

const { navigate, formData } = vi.hoisted(() => ({
  navigate: vi.fn(),
  formData: {
    firstName: 'Mapped',
    lastName: 'Driver',
    mobileNumber: '+919876543210',
    password: 'test-password',
    enterpriseRoleId: 'role1',
    vehicleId: 'v1',
  },
}));
vi.mock('react-router-dom', async (original) => ({
  ...(await original()),
  useNavigate: () => navigate,
}));
vi.mock('react-toastify', () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));
vi.mock('../../contexts/BranchContext', () => ({ useActiveBranch: () => ({ branchId: null }) }));
vi.mock('../AccessControl/accessControlService', () => ({
  default: { getRolesAndCatalog: async () => ({ roles: [] }) },
}));
vi.mock('./DriverService.js', () => ({
  DriverService: {
    addDriver: vi.fn(),
    updateDriver: vi.fn(),
    getEmployeeDocuments: async () => [],
  },
}));
vi.mock('../../services/DriverVehicleAssignmentService', () => ({
  default: {
    getActiveAssignment: vi.fn(),
    createAssignment: vi.fn(),
    endAssignment: vi.fn(),
    idOf: (value) => value?._id || value || '',
  },
}));
vi.mock('../../services/ComplianceService', () => ({
  ComplianceService: { getLicence: vi.fn(), saveLicence: vi.fn() },
}));
vi.mock('./Component/BasicInformationForm.jsx', () => ({
  default: ({ onSubmit, ref, initialData, showLicence }) => (
    <form
      ref={ref}
      aria-label={`licence ${showLicence ? initialData.licenseNumber || 'empty' : 'hidden'}`}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ ...initialData, ...formData });
      }}
    />
  ),
}));
vi.mock('./Component/DocumentUpload.jsx', () => ({ default: () => null }));
vi.mock('./Component/PageHeader.jsx', () => ({ default: () => null }));
vi.mock('./ImportEmployeeDialog.jsx', () => ({ default: () => null }));

beforeEach(() => {
  vi.clearAllMocks();
  DriverService.addDriver.mockResolvedValue({ id: 'd1' });
  DriverService.updateDriver.mockResolvedValue({ id: 'd1' });
  Assignments.getActiveAssignment.mockResolvedValue(null);
});

it('keeps assignment failures on screen and retries the saved employee without creating a duplicate', async () => {
  Assignments.createAssignment
    .mockRejectedValueOnce(new Error('Assignment unavailable'))
    .mockResolvedValueOnce({ _id: 'a1' });
  render(
    <MemoryRouter>
      <AddDriverPage />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Add Employee' }));
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
  expect(toast.success).not.toHaveBeenCalled();
  expect(navigate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(navigate).toHaveBeenCalledWith('/drivers'));
  expect(DriverService.addDriver).toHaveBeenCalledOnce();
  expect(DriverService.updateDriver).toHaveBeenCalledWith(null, 'd1', expect.anything());
  expect(Assignments.createAssignment).toHaveBeenLastCalledWith(
    expect.objectContaining({ driverId: 'd1', vehicleId: 'v1' }),
  );
});

describe('licence details', () => {
  const openEdit = () =>
    render(
      <MemoryRouter
        initialEntries={[{ pathname: '/drivers/add', state: { editingDriver: { id: 'd1' } } }]}
      >
        <AddDriverPage />
      </MemoryRouter>,
    );
  const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  const typed = { licenseExpiryDate: '2029-06-30' };

  beforeEach(() => {
    formData.vehicleId = '';
    Object.assign(formData, typed);
    ComplianceService.getLicence.mockResolvedValue({
      id: 'd1',
      licenseNumber: 'XX0020200000001',
      expiryDate: null,
    });
    ComplianceService.saveLicence.mockResolvedValue({ id: 'd1' });
  });
  afterEach(() => {
    formData.vehicleId = 'v1';
    delete formData.licenseExpiryDate;
  });

  it('sends only what changed, and never through the employee update', async () => {
    openEdit();
    await screen.findByRole('form', { name: 'licence XX0020200000001' });
    save();
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/drivers'));
    expect(ComplianceService.saveLicence).toHaveBeenCalledWith('d1', typed);
    expect(DriverService.updateDriver.mock.calls[0][2]).not.toHaveProperty('licenseNumber');
  });

  it('does not offer or overwrite a licence it could not read', async () => {
    ComplianceService.getLicence.mockRejectedValue(new Error('offline'));
    openEdit();
    await screen.findByRole('form', { name: 'licence hidden' });
    save();
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/drivers'));
    expect(ComplianceService.saveLicence).not.toHaveBeenCalled();
  });
});

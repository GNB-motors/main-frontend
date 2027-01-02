import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as XLSX from 'xlsx';
import { ComplianceService } from '@/services/ComplianceService';
import ComplianceExcelDialog from './ComplianceExcelDialog';
import { buildWorkbook } from './complianceExcel';

vi.mock('@/services/ComplianceService', () => ({
  ComplianceService: { importDrivers: vi.fn(), importVehicles: vi.fn() },
}));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const TRUCK = {
  _id: 'a'.repeat(24),
  registrationNumber: 'TEST-TRUCK-1',
  documents: { RC: { expiryDate: '2027-12-30T18:30:00.000Z' } },
};
const change = {
  id: TRUCK._id,
  name: 'TEST-TRUCK-1',
  status: 'CHANGE',
  changes: [{ field: 'RC', from: null, to: '2027-12-30T18:30:00.000Z' }],
  errors: [],
};
const mistake = {
  id: 'x',
  name: 'TEST-TRUCK-9',
  status: 'ERROR',
  changes: [],
  errors: ['This truck is not in your list.'],
};
const answer = (rows, counts) => ({ rows, counts: { change: 0, same: 0, error: 0, ...counts } });

const upload = async () => {
  const bytes = XLSX.write(await buildWorkbook('vehicles', [TRUCK]), {
    type: 'array',
    bookType: 'xlsx',
  });
  const file = new File([bytes], 'truck-paper-dates.xlsx');
  file.arrayBuffer = async () => bytes;
  fireEvent.change(screen.getByLabelText('Filled Excel file'), { target: { files: [file] } });
};

describe('ComplianceExcelDialog', () => {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    render(
      <ComplianceExcelDialog kind="vehicles" rows={[TRUCK]} onClose={onClose} onSaved={onSaved} />,
    );
  });

  it('shows what would change and saves only after a second press', async () => {
    ComplianceService.importVehicles.mockResolvedValue(answer([change], { change: 1 }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    await upload();
    expect(await screen.findByText('RC valid till: empty → 31 Dec 2027')).toBeInTheDocument();
    expect(ComplianceService.importVehicles).toHaveBeenCalledWith(
      [expect.objectContaining({ id: TRUCK._id, RC: '31-12-2027' })],
      { dryRun: true },
    );
    expect(onSaved).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Save 1 truck' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(ComplianceService.importVehicles).toHaveBeenLastCalledWith(expect.any(Array), {
      dryRun: false,
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('keeps the rows with a mistake on screen after saving the others', async () => {
    ComplianceService.importVehicles.mockResolvedValue(
      answer([change, mistake], { change: 1, error: 1 }),
    );
    await upload();
    fireEvent.click(await screen.findByRole('button', { name: 'Save 1 truck' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('This truck is not in your list.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Save/ })).toBeNull();
  });

  it('shows a refusal in the dialog', async () => {
    ComplianceService.importVehicles.mockRejectedValue(new Error('The server is not reachable.'));
    await upload();
    expect(await screen.findByRole('alert')).toHaveTextContent('The server is not reachable.');
  });
});

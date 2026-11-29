import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import TripOpsService from '../../../services/TripOpsService';
import LocationsGstCard from './LocationsGstCard';

const flags = { gstIntegration: true };
vi.mock('../../../contexts/FeatureFlagsContext.jsx', () => ({
  useFeatureFlags: () => ({ ready: true, isEnabled: (key) => flags[key] === true }),
}));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../../../services/TripOpsService', () => ({
  default: {
    gstBranches: vi.fn(),
    gstBranchStatus: vi.fn(),
    branchGst: vi.fn(),
    saveBranchGst: vi.fn(),
  },
}));

const branches = [{ _id: 'b1', name: 'Durgapur', gstin: '' }];
const settings = {
  branchId: 'b1',
  name: 'Durgapur',
  gstin: '',
  transporterId: '',
  ewbUsername: '',
  hasEwbPassword: false,
  registeredOnGsp: false,
};

describe('Settings › Locations › GST', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.gstIntegration = true;
    TripOpsService.gstBranches.mockResolvedValue({
      branches: [
        {
          _id: 'b1',
          name: 'Durgapur',
          gstin: null,
          setup: { state: 'GSTIN_MISSING', missing: ['gstin'] },
          sync: { status: 'NOT_CONFIGURED' },
        },
      ],
    });
    TripOpsService.gstBranchStatus.mockResolvedValue({
      branch: { _id: 'b1', setup: { state: 'GSTIN_MISSING', missing: ['gstin'] }, sync: null },
    });
    TripOpsService.branchGst.mockResolvedValue(settings);
  });

  it('is not shown to someone who cannot manage locations', () => {
    const { container } = render(<LocationsGstCard branches={branches} canManage={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows each branch with its setup state', async () => {
    render(<LocationsGstCard branches={branches} canManage />);
    expect(await screen.findByText('GSTIN missing')).toBeInTheDocument();
    expect(screen.getByText('No GSTIN on record')).toBeInTheDocument();
  });

  it('checks the GSTIN as it is typed and will not save a typo', async () => {
    render(<LocationsGstCard branches={branches} canManage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Set up GST for Durgapur' }));
    const input = await screen.findByLabelText('GSTIN');
    fireEvent.change(input, { target: { value: '27AAPFU0939F1ZX' } });
    expect(screen.getByText(/check digit/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save GST settings' })).toBeDisabled();
    fireEvent.change(input, { target: { value: '27aapfu0939f1zv' } });
    expect(screen.getByText('Looks right · state code 27')).toBeInTheDocument();
  });

  it('saves only what changed; a refusal keeps what was typed', async () => {
    TripOpsService.saveBranchGst.mockRejectedValueOnce({
      status: 400,
      body: { message: 'Bad GSTIN' },
    });
    render(<LocationsGstCard branches={branches} canManage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Set up GST for Durgapur' }));
    fireEvent.change(await screen.findByLabelText('GSTIN'), {
      target: { value: '27AAPFU0939F1ZV' },
    });
    fireEvent.change(screen.getByLabelText('E-way bill portal password'), {
      target: { value: 'pw-12345' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save GST settings' }));
    await waitFor(() =>
      expect(TripOpsService.saveBranchGst).toHaveBeenCalledWith({
        id: 'b1',
        gstin: '27AAPFU0939F1ZV',
        ewbPassword: 'pw-12345',
      }),
    );
    expect(screen.getByLabelText('GSTIN')).toHaveValue('27AAPFU0939F1ZV');
  });

  it('shows the live pull state only with the GST integration on', async () => {
    flags.gstIntegration = false;
    render(<LocationsGstCard branches={branches} canManage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Set up GST for Durgapur' }));
    await screen.findByLabelText('GSTIN');
    expect(screen.queryByText('Live state')).toBeNull();
    expect(TripOpsService.gstBranchStatus).not.toHaveBeenCalled();
  });
});

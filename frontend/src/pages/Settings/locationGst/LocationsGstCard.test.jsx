import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { toast } from 'react-toastify';
import TripOpsService from '../../../services/TripOpsService';
import GstApi from '../../GstPosition/GstPositionService';
import LocationsGstCard from './LocationsGstCard';

vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('../../GstPosition/GstPositionService', () => ({ default: { testAuth: vi.fn() } }));
vi.mock('../../../services/TripOpsService', () => ({
  default: {
    gstBranches: vi.fn(),
    gstBranchStatus: vi.fn(),
    branchGst: vi.fn(),
    saveBranchGst: vi.fn(),
  },
}));

const GSTIN = '27AAPFU0939F1ZV';
const branches = [
  { _id: 'b1', name: 'Chennai', isDefault: true },
  { _id: 'b2', name: 'Durgapur' },
  { _id: 'b3', name: 'Asansol' },
];
const none = { gstin: '', transporterId: '', ewbUsername: '', hasEwbPassword: false };
const onReg = {
  gstin: GSTIN,
  transporterId: '',
  ewbUsername: 'gnb_ewb',
  hasEwbPassword: true,
  registeredOnGsp: true,
};

function settingsFor(map) {
  TripOpsService.branchGst.mockImplementation(async (id) => map[id]);
}

describe('Settings › Locations › GST registrations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    TripOpsService.gstBranches.mockResolvedValue({ branches: [] });
    TripOpsService.gstBranchStatus.mockResolvedValue({ branch: null });
    TripOpsService.saveBranchGst.mockResolvedValue({});
    GstApi.testAuth.mockResolvedValue({ ok: true });
  });

  it('is not shown to someone who cannot manage locations', () => {
    const { container } = render(<LocationsGstCard branches={branches} canManage={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('sets up one GSTIN for the business with every location ticked from the start', async () => {
    settingsFor({ b1: none, b2: none, b3: none });
    render(<LocationsGstCard branches={branches} canManage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Set up GST' }));
    for (const name of ['Chennai', 'Durgapur', 'Asansol']) {
      expect(screen.getByRole('checkbox', { name })).toBeChecked();
    }
    fireEvent.change(screen.getByLabelText('GSTIN'), { target: { value: GSTIN } });
    fireEvent.change(screen.getByLabelText('E-way bill portal username'), {
      target: { value: 'gnb_ewb' },
    });
    fireEvent.change(screen.getByLabelText('E-way bill portal password'), {
      target: { value: 'pw-12345' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save GST' }));
    await waitFor(() => expect(TripOpsService.saveBranchGst).toHaveBeenCalledTimes(3));
    for (const id of ['b1', 'b2', 'b3']) {
      expect(TripOpsService.saveBranchGst).toHaveBeenCalledWith(
        expect.objectContaining({
          id,
          gstin: GSTIN,
          ewbUsername: 'gnb_ewb',
          ewbPassword: 'pw-12345',
        }),
      );
    }
  });

  it('shows one registration covering all locations, with Assign', async () => {
    settingsFor({ b1: onReg, b2: onReg, b3: onReg });
    render(<LocationsGstCard branches={branches} canManage />);
    const row = (await screen.findByText(GSTIN)).closest('tr');
    expect(within(row).getByText('All locations (3)')).toBeInTheDocument();
    expect(within(row).getByText('gnb_ewb')).toBeInTheDocument();
    expect(
      within(row).getByRole('button', { name: `Assign locations to ${GSTIN}` }),
    ).toBeInTheDocument();
  });

  it('Assign: unticking a location takes the GSTIN off it and keeps the rest', async () => {
    settingsFor({ b1: onReg, b2: onReg, b3: onReg });
    render(<LocationsGstCard branches={branches} canManage />);
    fireEvent.click(await screen.findByRole('button', { name: `Assign locations to ${GSTIN}` }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Asansol' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save locations' }));
    await waitFor(() =>
      expect(TripOpsService.saveBranchGst).toHaveBeenCalledWith({
        id: 'b3',
        gstin: '',
        transporterId: '',
        registeredOnGsp: false,
      }),
    );
    expect(TripOpsService.saveBranchGst).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'b1', gstin: GSTIN }),
    );
  });

  it('Assign: adding a location asks for the password once (it is never sent back)', async () => {
    settingsFor({ b1: onReg, b2: onReg, b3: none });
    render(<LocationsGstCard branches={branches} canManage />);
    expect(await screen.findByText(/Asansol has no GST registration/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: `Assign locations to ${GSTIN}` }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Asansol' }));
    const save = screen.getByRole('button', { name: 'Save locations' });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Portal password for the added locations'), {
      target: { value: 'pw-12345' },
    });
    fireEvent.click(save);
    await waitFor(() =>
      expect(TripOpsService.saveBranchGst).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'b3', gstin: GSTIN, ewbPassword: 'pw-12345' }),
      ),
    );
  });

  describe('a login typed in the panel', () => {
    const typeAndSave = async () => {
      settingsFor({ b1: onReg, b2: onReg, b3: onReg });
      render(<LocationsGstCard branches={branches} canManage />);
      fireEvent.click(
        await screen.findByRole('button', { name: `Edit GST registration ${GSTIN}` }),
      );
      expect(screen.getByText('Test the login')).toBeEnabled();
      fireEvent.change(screen.getByLabelText('E-way bill portal password'), {
        target: { value: 'new-pw' },
      });
      // The button tests the saved login, which is not the one just typed.
      expect(screen.getByText('Test the login')).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Save GST' }));
    };

    it('is tried once after the save, and a refusal is said', async () => {
      GstApi.testAuth.mockResolvedValue({ ok: false, kind: 'EWB_AUTH', message: 'Invalid login' });
      await typeAndSave();
      await waitFor(() =>
        expect(toast.warn).toHaveBeenCalledWith(expect.stringContaining('Invalid login')),
      );
      expect(GstApi.testAuth).toHaveBeenCalledTimes(1);
      expect(GstApi.testAuth).toHaveBeenCalledWith('b1');
      expect(toast.success).not.toHaveBeenCalled();
    });

    it('says so when the portal accepted it', async () => {
      await typeAndSave();
      await waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('accepted the login')),
      );
    });

    it('claims nothing when the test cannot run', async () => {
      GstApi.testAuth.mockRejectedValue({ status: 404 });
      await typeAndSave();
      await waitFor(() => expect(toast.success).toHaveBeenCalledWith('GST saved for 3 locations'));
      expect(toast.warn).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it.each(['PROVIDER_DOWN', 'RATE_LIMIT', 'APP_AUTH', 'PRODUCT'])(
      'keeps %s separate from a refused customer login after saving',
      async (kind) => {
        GstApi.testAuth.mockResolvedValue({ ok: false, kind, message: 'GNB must retry.' });
        await typeAndSave();
        await waitFor(() =>
          expect(toast.success).toHaveBeenCalledWith(
            'GST saved for 3 locations. The login could not be tested: GNB must retry.',
          ),
        );
        expect(toast.warn).not.toHaveBeenCalled();
      },
    );
  });

  it.each([
    ['EWB_AUTH', 'The portal login did not work: Check the API user.', true],
    ['APP_AUTH', 'The login could not be tested: Check the API user.', false],
    ['SWITCHED_OFF', 'The login was not tested: Check the API user.', false],
  ])(
    'the manual login test displays %s with the same meaning as the save test',
    async (kind, text, refused) => {
      settingsFor({ b1: onReg, b2: onReg, b3: onReg });
      GstApi.testAuth.mockResolvedValue({ ok: false, kind, message: 'Check the API user.' });
      render(<LocationsGstCard branches={branches} canManage />);
      fireEvent.click(
        await screen.findByRole('button', { name: `Edit GST registration ${GSTIN}` }),
      );
      fireEvent.click(screen.getByText('Test the login'));
      const result = await screen.findByText(text);
      expect(result.classList.contains('is-bad')).toBe(refused);
      expect(result).not.toHaveClass('is-ok');
    },
  );

  it('a location on a second GSTIN is its own row, and ticking it elsewhere moves it', async () => {
    const other = { ...onReg, gstin: '33AAACH7409R1Z8', ewbUsername: 'tn_ewb' };
    settingsFor({ b1: other, b2: onReg, b3: onReg });
    render(<LocationsGstCard branches={branches} canManage />);
    expect(await screen.findByText('33AAACH7409R1Z8')).toBeInTheDocument();
    expect(screen.getByText(GSTIN)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: `Assign locations to ${GSTIN}` }));
    expect(screen.getByText('On 33AAACH7409R1Z8')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Chennai' }));
    expect(screen.getByText(/moves to this registration/)).toBeInTheDocument();
  });

  it('keeps the password write-only: never shown, replaced only when typed', async () => {
    // Even if a server ever sent a password back, the form must not read it.
    settingsFor({ b1: { ...onReg, ewbPassword: 'leaked' }, b2: onReg, b3: onReg });
    render(<LocationsGstCard branches={branches} canManage />);
    fireEvent.click(await screen.findByRole('button', { name: `Edit GST registration ${GSTIN}` }));
    const input = screen.getByLabelText('E-way bill portal password');
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('placeholder', 'Saved · type a new one to replace');
    expect(screen.getByRole('button', { name: 'Show' })).toBeDisabled();
    fireEvent.change(input, { target: { value: 'new-pw' } });
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(input).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Save GST' }));
    await waitFor(() =>
      expect(TripOpsService.saveBranchGst).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'b1', ewbPassword: 'new-pw' }),
      ),
    );
  });
});

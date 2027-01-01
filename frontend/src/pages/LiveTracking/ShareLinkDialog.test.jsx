import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import ShareLinkDialog from './ShareLinkDialog.jsx';
import useVehicleShareDialog from './useVehicleShareDialog.js';
import { ShareService } from '../../services/ShareService';

vi.mock('../../services/ShareService', () => ({
  ShareService: { createShareLink: vi.fn(), listShareLinks: vi.fn(), revokeShareLink: vi.fn() },
}));

const link = (over = {}) => ({
  token: 't1',
  url: 'https://app.example/track/t1',
  options: { mode: 'BOTH', trailHours: 6 },
  expiresAt: '2026-10-15T09:00:00Z',
  active: true,
  sharedBy: 'Test Manager',
  ...over,
});

function Harness({ showToast }) {
  const dialog = useVehicleShareDialog(showToast);
  return dialog.shareDialog ? (
    <ShareLinkDialog {...dialog} showToast={showToast} />
  ) : (
    <button type="button" onClick={() => dialog.handleShareVehicle({ plate: 'WB01ZZ0001' })}>
      open
    </button>
  );
}

const open = async () => {
  const showToast = vi.fn();
  render(<Harness showToast={showToast} />);
  fireEvent.click(screen.getByText('open'));
  await screen.findByText(/Active links/);
  return showToast;
};

describe('ShareLinkDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ShareService.listShareLinks.mockResolvedValue([]);
    ShareService.createShareLink.mockResolvedValue(link());
    ShareService.revokeShareLink.mockResolvedValue({});
  });

  it('shares past hours only, as a fixed window', async () => {
    await open();
    fireEvent.click(screen.getByLabelText('Trail only, past hours'));
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-01-05T06:00' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-01-05T18:00' } });
    fireEvent.click(screen.getByText('Create link'));
    await screen.findByLabelText('Shareable tracking link');
    expect(ShareService.createShareLink).toHaveBeenCalledWith(
      expect.objectContaining({
        resource: { registrationNumber: 'WB01ZZ0001' },
        ttlDays: 7,
        options: {
          mode: 'TRAIL',
          from: '2026-01-05T00:30:00.000Z',
          to: '2026-01-05T12:30:00.000Z',
        },
      }),
    );
  });

  it('does not ask the server for a window it would refuse', async () => {
    await open();
    fireEvent.click(screen.getByLabelText('Trail only, past hours'));
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-01-05T06:00' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-01-07T06:00' } });
    fireEvent.click(screen.getByText('Create link'));
    expect(screen.getByRole('alert')).toHaveTextContent('at most 24 hours');
    expect(ShareService.createShareLink).not.toHaveBeenCalled();
  });

  it("shows the server's reason when a link is refused", async () => {
    ShareService.createShareLink.mockRejectedValue({
      response: {
        status: 400,
        data: { message: 'This truck sent no position in the chosen time.' },
      },
    });
    await open();
    fireEvent.click(screen.getByText('Create link'));
    expect(await screen.findByRole('alert')).toHaveTextContent('sent no position');
  });

  it('says when a live link has an empty trail', async () => {
    ShareService.createShareLink.mockResolvedValue(link({ trailHasPoints: false }));
    await open();
    fireEvent.click(screen.getByText('Create link'));
    expect(await screen.findByRole('status')).toHaveTextContent('the trail is empty for now');
  });

  it('lists the active links and turns one off', async () => {
    ShareService.listShareLinks.mockResolvedValueOnce([link()]).mockResolvedValue([]);
    const showToast = await open();
    expect(await screen.findByText('Active links (1)')).toBeInTheDocument();
    expect(screen.getByText(/Works until 15 Oct, 2:30 pm · by Test Manager/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Turn off'));
    await screen.findByText('No active link for this truck.');
    expect(ShareService.revokeShareLink).toHaveBeenCalledWith('t1');
    expect(showToast).toHaveBeenCalledWith('Link turned off');
  });
});

describe('useVehicleShareDialog', () => {
  it('keeps the old default: live with 6 hours of trail', async () => {
    ShareService.createShareLink.mockResolvedValue(link());
    const { result } = renderHook(() => useVehicleShareDialog(vi.fn()));
    act(() => result.current.handleShareVehicle({ plate: 'WB01ZZ0001' }));
    act(() => result.current.submitShareLink());
    await waitFor(() => expect(result.current.shareDialog.url).toBe(link().url));
    expect(ShareService.createShareLink).toHaveBeenLastCalledWith(
      expect.objectContaining({ options: { mode: 'BOTH', trailHours: 6 } }),
    );
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PublicTrackingPage from './PublicTrackingPage.jsx';
import { ShareService } from '../../services/ShareService';

vi.mock('../../services/ShareService', () => ({
  ShareService: { getPublicShare: vi.fn(), getPublicShareTrail: vi.fn() },
}));
vi.mock('@react-google-maps/api', () => ({
  useLoadScript: () => ({ isLoaded: false }),
  GoogleMap: () => null,
  MarkerF: () => null,
  PolylineF: () => null,
}));

const open = () =>
  render(
    <MemoryRouter initialEntries={['/track/tok']}>
      <Routes>
        <Route path="/track/:token" element={<PublicTrackingPage />} />
      </Routes>
    </MemoryRouter>,
  );

const pastTrail = {
  registrationNumber: 'WB01ZZ0001',
  mode: 'TRAIL',
  trailFrom: '2026-01-05T00:30:00Z',
  trailTo: '2026-01-05T12:30:00Z',
};

describe('PublicTrackingPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows a trail-only link as past hours, without live words', async () => {
    ShareService.getPublicShare.mockResolvedValue(pastTrail);
    ShareService.getPublicShareTrail.mockResolvedValue({
      points: [
        { latitude: 22.5, longitude: 88.3 },
        { latitude: 22.6, longitude: 88.4 },
      ],
    });
    open();
    expect(await screen.findByText('Shared vehicle trail')).toBeInTheDocument();
    expect(screen.getByText('5 Jan, 6:00 am to 6:00 pm')).toBeInTheDocument();
    expect(screen.queryByText('Speed')).toBeNull();
    expect(screen.queryByText('Offline')).toBeNull();
    expect(screen.queryByText(/waiting for a GPS fix/)).toBeNull();
    // The trail is asked for in an effect after the text is on the page.
    await waitFor(() => expect(ShareService.getPublicShareTrail).toHaveBeenCalledTimes(1));
  });

  it('tells a failed trail from an empty one', async () => {
    ShareService.getPublicShare.mockResolvedValue(pastTrail);
    ShareService.getPublicShareTrail
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue({ points: [] });
    open();
    expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByText('No position was recorded in these hours.')).toBeInTheDocument();
  });

  it('keeps old links: live panel, trail behind its button', async () => {
    ShareService.getPublicShare.mockResolvedValue({
      registrationNumber: 'WB01ZZ0001',
      status: 'moving',
      speed: 42,
      latitude: 22.5,
      longitude: 88.3,
      trailHours: 6,
    });
    open();
    expect(await screen.findByText('42 km/h')).toBeInTheDocument();
    expect(screen.getByText('Live vehicle tracking')).toBeInTheDocument();
    expect(screen.getByText('Show trail')).toBeInTheDocument();
    expect(ShareService.getPublicShareTrail).not.toHaveBeenCalled();
  });
});

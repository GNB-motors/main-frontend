import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GstApi from './GstPositionService';
import GstPositionPage from './GstPositionPage';

vi.mock('./GstPositionService', () => ({
  default: {
    position: vi.fn(),
    rows: vi.fn(),
    settings: vi.fn(),
    saveSettings: vi.fn(),
  },
}));

const position = {
  month: '2026-12',
  fy: '2026-27',
  option: 'FCM_18',
  output: { gst: 100000, taxable: 555555, bills: 12 },
  credit: { eligible: 60000, ineligible: 5000, bills: 9 },
  carriedIn: 10000,
  cashToPay: 30000,
  carriedOut: 25000,
  keepPer100: 60,
  whatIf5: {
    yourGstAt5: 30000,
    creditLost: 60000,
    netDifference: -30000,
    why: 'the 5 % option loses the credit',
  },
  dueDate: '2026-12-20T00:00:00Z',
  untaxedBills: { count: 0, before: null },
  notes: ['One bill has no HSN yet'],
  asOf: null,
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <GstPositionPage />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  GstApi.position.mockResolvedValue(position);
  GstApi.rows.mockResolvedValue({ rows: [] });
  GstApi.settings.mockResolvedValue({ gtaOptions: [{ fy: '2026-27', option: 'FCM_18' }] });
  GstApi.saveSettings.mockResolvedValue({ gtaOptions: [{ fy: '2026-27', option: 'FCM_5' }] });
});

describe('GstPositionPage', () => {
  it('shows the five numbers, each with the sentence that explains it', async () => {
    renderPage();

    expect(await screen.findByText('GST you charged')).toBeInTheDocument();
    expect(screen.getByText(/from 12 sales bills/)).toBeInTheDocument();
    expect(screen.getByText('Credit you can claim')).toBeInTheDocument();
    expect(screen.getByText(/from 9 purchase bills/)).toBeInTheDocument();
    expect(screen.getByText(/Cash to pay by 20 December 2026/)).toBeInTheDocument();
    expect(screen.getByText('Credit carried forward')).toBeInTheDocument();
    expect(screen.getByText(/you keep ₹60 back as credit/)).toBeInTheDocument();
    expect(
      screen.getByText('Estimate from bills in GNB — confirm with your CA before filing.'),
    ).toBeInTheDocument();
  });

  it('opens the bills behind a number when the owner asks for them', async () => {
    GstApi.rows.mockResolvedValue({
      rows: [
        {
          ref: 'INV-1',
          date: '2026-12-02',
          party: 'Steel Traders',
          taxable: 50000,
          gst: 9000,
          counts: 1,
          why: '18 % on this bill',
        },
      ],
    });
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'See the 12 sales bills' }));

    await waitFor(() =>
      expect(GstApi.rows).toHaveBeenCalledWith(
        expect.objectContaining({ side: 'output' }),
        expect.anything(),
      ),
    );
    expect(await screen.findByText('INV-1')).toBeInTheDocument();
    expect(screen.getByText('18 % on this bill')).toBeInTheDocument();
  });

  it('says what the 5 % option would cost', async () => {
    renderPage();
    expect(await screen.findByText('What if you had charged 5 %?')).toBeInTheDocument();
    expect(screen.getByText('the 5 % option loses the credit')).toBeInTheDocument();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import UsageAnalyticsPage from './UsageAnalyticsPage';
import { getOrgUsageSummary } from '../../services/UsageAnalyticsService';

vi.mock('../../services/UsageAnalyticsService', () => ({ getOrgUsageSummary: vi.fn() }));

const ORG = '64b000000000000000000001';
const payload = {
  org: { _id: ORG, name: 'BD Roadlines' },
  state: 'LEARNED',
  computedAt: '2026-10-22T02:00:00Z',
  window: { from: '2026-10-20', to: '2026-10-21' },
  learned: { totalViews: 40, userDays: 3, engagementFloor: 20 },
  surfaces: [
    {
      surfaceKey: '/reports',
      disposition: 'BELOW_ORG_FLOOR',
      evidence: { views: 3, activeDays: 2, followOn: 1, viewsByRole: { OWNER: 3 } },
    },
    {
      surfaceKey: '/live-tracking',
      disposition: 'AT_OR_ABOVE_FLOOR',
      evidence: { views: 37, activeDays: 2 },
    },
    { surfaceKey: '/old-screen', disposition: 'NEVER_OPENED', evidence: {} },
  ],
  daily: [
    { day: '2026-10-20', views: 10 },
    { day: '2026-10-21', views: 30 },
  ],
};

function mount() {
  return render(
    <MemoryRouter initialEntries={[`/superadmin/organizations/${ORG}/usage`]}>
      <Routes>
        <Route path="/superadmin/organizations/:orgId/usage" element={<UsageAnalyticsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}
const rowFor = (name) => screen.queryByRole('rowheader', { name: new RegExp(name) });

beforeEach(() => {
  vi.clearAllMocks();
  getOrgUsageSummary.mockResolvedValue(payload);
});

describe('App usage for one organization (superadmin)', () => {
  it('reads the organization from the URL against the full menu, with no links into its screens', async () => {
    mount();
    expect(await screen.findByText(/BD Roadlines · how many times/)).toBeInTheDocument();
    const args = getOrgUsageSummary.mock.calls[0][0];
    expect(args.orgId).toBe(ORG);
    expect(args.surfaces).toEqual(expect.arrayContaining(['/auto-trips', '/reports']));
    expect(rowFor('Reports')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Reports/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All organizations' })).toHaveAttribute(
      'href',
      '/superadmin/usage',
    );
    expect(screen.getByText(/Data through 2026-10-21/)).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAccessibleName(/Daily page opens/);
  });

  it('searches and filters screen activity and shows role counts', async () => {
    mount();
    await screen.findByText(/BD Roadlines/);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search screens' }), {
      target: { value: 'reports' },
    });
    expect(rowFor('/live-tracking')).not.toBeInTheDocument();
    expect(screen.getByText('OWNER: 3 opens')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'Usage category' }), {
      target: { value: 'NEVER_OPENED' },
    });
    expect(screen.getByText('No matching screens')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(rowFor('/live-tracking')).toBeInTheDocument();
  });

  it('recovers from failure with Retry', async () => {
    getOrgUsageSummary.mockRejectedValueOnce(new Error('Network unavailable'));
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText(/BD Roadlines/);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps incomplete history separate from an API failure', async () => {
    getOrgUsageSummary.mockResolvedValue({
      org: { _id: ORG, name: 'BD Roadlines' },
      state: 'INSUFFICIENT',
      window: {},
      learned: {},
      surfaces: [],
      daily: [],
    });
    mount();
    await screen.findByText('Collecting history', { selector: 'strong' });
    expect(screen.getByText('No screen history yet')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('aborts the read when the page unmounts', async () => {
    getOrgUsageSummary.mockReturnValue(new Promise(() => {}));
    const view = mount();
    await waitFor(() => expect(getOrgUsageSummary).toHaveBeenCalled());
    const signal = getOrgUsageSummary.mock.calls[0][0].signal;
    view.unmount();
    expect(signal.aborted).toBe(true);
  });
});

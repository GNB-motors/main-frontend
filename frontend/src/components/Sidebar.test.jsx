import { useState } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useFeatureFlags } from '../contexts/FeatureFlagsContext.jsx';

vi.mock('../contexts/FeatureFlagsContext.jsx', () => ({
  useFeatureFlags: vi.fn(),
  useOrganization: () => ({ organization: null }),
}));
vi.mock('../hooks/useApprovalBadges', () => ({ default: () => ({ approvals: 0, bills: 0 }) }));
vi.mock('../utils/session', async (actual) => ({
  ...(await actual()),
  getUserRole: () => 'OWNER',
  getThemeColor: () => null,
}));
vi.mock('../utils/colorTheme', () => ({ applyThemeToRoot: vi.fn() }));

function Harness({ initialOpen = true }) {
  const [open, setOpen] = useState(initialOpen);
  const location = useLocation();
  return (
    <>
      <button onClick={() => setOpen((value) => !value)}>Toggle</button>
      <Sidebar isSidebarOpen={open} setSidebarOpen={setOpen} />
      <output>{location.pathname}</output>
    </>
  );
}

const mount = (initialOpen = true) =>
  render(
    <MemoryRouter initialEntries={['/digest']}>
      <Harness initialOpen={initialOpen} />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  useFeatureFlags.mockReturnValue({ canAccess: () => true, isEnabled: () => true });
});

it('keeps Live Tracking above the scrolling menu after navigating to ERP Home', () => {
  render(
    <MemoryRouter initialEntries={['/live-tracking']}>
      <Harness />
    </MemoryRouter>,
  );

  const liveTracking = screen.getByRole('link', { name: 'Track' });
  const erpHome = screen.getByRole('link', { name: 'ERP Home' });
  const scrollingMenu = erpHome.closest('.sidebar-nav-scroll');
  expect(scrollingMenu).toBeInTheDocument();
  expect(liveTracking.nextElementSibling).toBe(scrollingMenu);
  expect(liveTracking).toHaveAttribute('aria-current', 'page');

  fireEvent.click(erpHome);
  expect(screen.getByRole('status')).toHaveTextContent('/erp');
  fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));
  fireEvent.click(screen.getByRole('link', { name: 'Track' }));
  expect(screen.getByRole('status')).toHaveTextContent('/live-tracking');
});

it('keeps Live Tracking hidden when the account has no Fleet access', () => {
  const isEnabled = (key) => key.startsWith('erp');
  useFeatureFlags.mockReturnValue({ canAccess: isEnabled, isEnabled });
  mount();

  expect(screen.getByRole('link', { name: 'ERP Home' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Track' })).not.toBeInTheDocument();
});

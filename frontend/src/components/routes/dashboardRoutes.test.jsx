import { describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Suspense } from 'react';

vi.mock('../../pages/Approvals/ApprovalsPage.jsx', () => ({
  default: () => <div>Approvals page</div>,
}));
vi.mock('../../pages/Superadmin/components/ReceiptApprovalDetailPage.jsx', () => ({
  default: () => <div>Receipt approval detail</div>,
}));
vi.mock('../../pages/Mileage/MileagePage.jsx', () => ({
  default: () => <div>Mileage target</div>,
}));
vi.mock('../../pages/LiveTracking/LiveTrackingPage.jsx', () => ({
  default: () => <div>Live tracking target</div>,
}));
vi.mock('../../pages/KhataLedger/KhataLedgerPage.jsx', () => ({
  default: () => <div>Assignments ledger target</div>,
}));
vi.mock('../../pages/Trip/TripDetailPage.jsx', () => ({
  default: () => <div>Legacy trip detail target</div>,
}));
vi.mock('../../pages/Drivers/DriverProfilePage.jsx', () => ({
  default: () => <div>Employee profile target</div>,
}));
vi.mock('../../pages/TripOps/EwayBills/EwayBillsPage.jsx', () => ({
  default: () => <div>E-way Bills page</div>,
}));
vi.mock('../../pages/TripOps/Downtime/VehicleDowntimePage.jsx', () => ({
  default: () => <div>Downtime page</div>,
}));
vi.mock('../../pages/TripOps/Costs/TripCostsPage.jsx', () => ({
  default: () => <div>Trip costs page</div>,
}));
vi.mock('../../pages/TripOps/Setup/TripOpsSetupPage.jsx', () => ({
  default: () => <div>Trip setup page</div>,
}));
vi.mock('../../pages/Intelligence/IntelligencePage.jsx', () => ({
  default: () => <div>Intelligence target</div>,
}));
vi.mock('../../pages/PlaceHub/PlaceHubPage.jsx', () => ({
  default: () => <div>Place Hub target</div>,
}));

vi.mock('../../pages/AlertInbox/AlertInboxPage.jsx', () => ({
  default: () => <div>Alert inbox target</div>,
}));

vi.mock('../../pages/RouteHub/RouteHubPage.jsx', () => ({
  default: () => <div>Route Hub target</div>,
}));

import dashboardRoutes from './dashboardRoutes';

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <CurrentLocation />
      {/* The shell's own loader — the route's inner fallback must win. */}
      <Suspense fallback={<div>outer shell</div>}>
        <Routes>{dashboardRoutes}</Routes>
      </Suspense>
    </MemoryRouter>,
  );

function CurrentLocation() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="current route">{pathname + search + hash}</output>;
}

describe('dashboard routes', () => {
  it.each(['/owner-alerts', '/fleet-alerts'])(
    'redirects retired %s links to the inbox with truck context',
    async (path) => {
      renderAt(`${path}?vehicle=WB11F8162&severity=critical&from=2026-11-01#details`);
      expect(await screen.findByText('Alert inbox target')).toBeInTheDocument();
      expect(screen.getByLabelText('current route')).toHaveTextContent(
        '/alert-inbox?inboxSearch=WB11F8162&inboxSeverity=critical#details',
      );
    },
  );
  it('redirects the removed Refuel Advisory page to live tracking with vehicle context', async () => {
    renderAt('/refuel-advisory?vehicle=WB11F8162');
    expect(await screen.findByText('Live tracking target')).toBeInTheDocument();
    expect(screen.getByLabelText('current route')).toHaveTextContent(
      '/live-tracking?vehicle=WB11F8162',
    );
  });
  // U09 — the approval routes used `fallback={null}`, so the content area went
  // blank while the chunk loaded.
  it('shows a page-shaped placeholder while an approval route loads', async () => {
    renderAt('/approvals');

    expect(screen.getByTestId('route-fallback')).toBeInTheDocument();
    expect(screen.queryByText('Approvals page')).not.toBeInTheDocument();

    // The real page replaces the placeholder once the chunk is in.
    await screen.findByText('Approvals page');
    expect(screen.queryByTestId('route-fallback')).not.toBeInTheDocument();
  });

  it('redirects legacy fuel and assignment links to their actual pages with filters intact', async () => {
    renderAt('/fuel-ledger?vehicle=WB11A1234&from=2026-11-01#fills');
    expect(await screen.findByText('Mileage target')).toBeInTheDocument();
    expect(screen.getByLabelText('current route')).toHaveTextContent(
      '/mileage?vehicle=WB11A1234&from=2026-11-01&tab=live#fills',
    );

    cleanup();
    renderAt('/vehicle-assignments?vehicleId=v1#current');
    expect(await screen.findByText('Assignments ledger target')).toBeInTheDocument();
    expect(screen.getByLabelText('current route')).toHaveTextContent(
      '/khata-ledger?vehicleId=v1&tab=assignments#current',
    );
  });

  it('redirects the old singular trip URL to its detail route without dropping context', async () => {
    renderAt('/trip/t%201?source=legacy#summary');
    expect(await screen.findByText('Legacy trip detail target')).toBeInTheDocument();
    expect(screen.getByLabelText('current route')).toHaveTextContent(
      '/trip-management/trip/t%201?source=legacy#summary',
    );
  });

  it('keeps dates, filters and hash when old Intelligence and Places URLs redirect', async () => {
    renderAt('/performance?from=2026-11-01&to=2026-11-07&vehicle=WB11A1234#scores');
    expect(await screen.findByText('Intelligence target')).toBeInTheDocument();
    expect(screen.getByLabelText('current route')).toHaveTextContent(
      '/intelligence?from=2026-11-01&to=2026-11-07&vehicle=WB11A1234&tab=perfVehicles#scores',
    );

    cleanup();
    renderAt('/places?place=poi-7&from=2026-11-01&to=2026-11-07#map');
    expect(await screen.findByText('Place Hub target')).toBeInTheDocument();
    expect(screen.getByLabelText('current route')).toHaveTextContent(
      '/place-hub?place=site%3Apoi-7&from=2026-11-01&to=2026-11-07#map',
    );
  });

  it('opens an employee profile as a route distinct from the add/edit form', async () => {
    renderAt('/drivers/employee-42');
    expect(await screen.findByText('Employee profile target')).toBeInTheDocument();
    expect(screen.getByLabelText('current route')).toHaveTextContent('/drivers/employee-42');
  });

  it.each([
    ['/trip-ops/eway-bills', 'E-way Bills page'],
    ['/trip-ops/downtime', 'Downtime page'],
    ['/trip-ops/costs', 'Trip costs page'],
    ['/trip-ops/setup', 'Trip setup page'],
  ])('opens Trip Operations child route %s directly', async (path, pageName) => {
    renderAt(`${path}?from=deep-link#panel`);
    expect(await screen.findByText(pageName)).toBeInTheDocument();
    expect(screen.getByLabelText('current route')).toHaveTextContent(
      `${path}?from=deep-link#panel`,
    );
  });
});

it('redirects the old Optimal Speed URL into Route Hub while keeping its filters', async () => {
  renderAt('/optimal-speed?vehicle=WB11F8162#from-report');
  expect(await screen.findByText('Route Hub target')).toBeInTheDocument();
  expect(screen.getByLabelText('current route')).toHaveTextContent(
    '/route-hub?vehicle=WB11F8162&tab=optimal-speed#from-report',
  );
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import RouteHubPage from './RouteHubPage';
import RouteHubService from '../../services/RouteHubService';
vi.mock('../../services/RouteHubService', () => ({
  default: { getVehicles: vi.fn(), getCorridors: vi.fn() },
}));
vi.mock('./views/OverviewView.jsx', () => ({ default: () => <div>Hub overview</div> }));
vi.mock('./views/ReplayView.jsx', () => ({
  default: ({ params }) => <div>Hub replay: {params.get('v')}</div>,
}));
vi.mock('./views/ProfitabilityView.jsx', () => ({ default: () => <div>Hub running cost</div> }));
vi.mock('./views/IntelligenceView.jsx', () => ({ default: () => <div>Hub slow roads</div> }));
vi.mock('./views/DeviationView.jsx', () => ({ default: () => <div>Hub deviations</div> }));
vi.mock('../OptimalSpeed/OptimalSpeedPage.jsx', () => ({
  default: ({ embedded }) => (
    <div>Optimal speed content {embedded ? 'embedded' : 'standalone'}</div>
  ),
}));
function Location() {
  const loc = useLocation();
  return (
    <output data-testid="location">
      {loc.pathname}
      {loc.search}
    </output>
  );
}
function page(entry = '/route-hub') {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Location />
      <RouteHubPage />
    </MemoryRouter>,
  );
}
beforeEach(() => {
  RouteHubService.getVehicles.mockResolvedValue([{ _id: 'v1', registrationNumber: 'WB11T0662' }]);
  RouteHubService.getCorridors.mockResolvedValue([]);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
describe('Route Hub search', () => {
  it('keeps replay deep links inside Route Hub', async () => {
    page('/route-hub?tab=replay&v=WB11T0662');
    expect(await screen.findByText('Hub replay: WB11T0662')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/route-hub?tab=replay&v=WB11T0662');
  });
  it('opens vehicle search results in the hub replay instead of Live Tracking', async () => {
    page();
    await waitFor(() => expect(RouteHubService.getVehicles).toHaveBeenCalled());
    const search = screen.getByRole('textbox', { name: 'Search vehicle, trip or corridor' });
    fireEvent.change(search, { target: { value: 'WB11T0662' } });
    await screen.findByRole('button', { name: /WB11T0662 Vehicle/ });
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(await screen.findByText('Hub replay: WB11T0662')).toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/route-hub?tab=replay&v=WB11T0662');
  });
});

it('opens Optimal Speed as the last Route Hub tab', async () => {
  page();
  const tabs = screen.getAllByRole('link');
  expect(tabs.at(-1)).toHaveTextContent('Optimal Speed');
  fireEvent.click(screen.getByRole('link', { name: 'Optimal Speed' }));
  expect(await screen.findByText('Optimal speed content embedded')).toBeInTheDocument();
  expect(screen.getByTestId('location')).toHaveTextContent('/route-hub?tab=optimal-speed');
  expect(screen.getByRole('link', { name: 'Optimal Speed' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});
it('keeps the order of the tabs and names each by what it shows', () => {
  page();
  expect(screen.getAllByRole('link').map((tab) => tab.textContent)).toEqual([
    'Overview',
    'Route deviation',
    'Route replay',
    'Running cost',
    'Overspeed audit',
    'Slow roads',
    'Optimal Speed',
  ]);
});
it.each([
  ['profitability', 'Running cost', 'Hub running cost'],
  ['intelligence', 'Slow roads', 'Hub slow roads'],
])('still opens an old ?tab=%s link, on the tab named %s', async (tab, name, content) => {
  page(`/route-hub?tab=${tab}`);
  expect(await screen.findByText(content)).toBeInTheDocument();
  expect(screen.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
});
it('names the open tab in the quick filter as the tab itself is named', async () => {
  page('/route-hub?tab=profitability');
  const search = screen.getByRole('textbox', { name: 'Search vehicle, trip or corridor' });
  fireEvent.change(search, { target: { value: 'WB01' } });
  fireEvent.click(await screen.findByRole('button', { name: /Filter "WB01" in Running cost/ }));
  expect(screen.getByTestId('location')).toHaveTextContent('/route-hub?tab=profitability&q=WB01');
});
it('supports directly opening the Optimal Speed tab', async () => {
  page('/route-hub?tab=optimal-speed');
  expect(await screen.findByText('Optimal speed content embedded')).toBeInTheDocument();
});

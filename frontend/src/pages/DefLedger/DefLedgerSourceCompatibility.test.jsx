import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import apiClient from '../../utils/axiosConfig';
import DefLedgerPage from './DefLedgerPage';

vi.mock('../../utils/axiosConfig', () => ({ default: { get: vi.fn() } }));

it('populates and applies source choices against the deployed ledger payload without source metadata', async () => {
  const vehicles = [
    {
      vehicleId: 'tata',
      registrationNumber: 'WB11A1111',
      status: 'COMPLIANT',
      telemetryDefL: 12,
      claimsTracked: false,
    },
    {
      vehicleId: 'ialert',
      registrationNumber: 'WB11B2222',
      status: 'FLAGGED',
      telemetryDefL: 30,
      claimsTracked: false,
    },
  ];
  apiClient.get.mockImplementation((url) => {
    if (url === '/api/def-ledger')
      return Promise.resolve({
        data: { data: { vehicles, totals: { vehicles: 2, flagged: 1 }, claimsTracked: false } },
      });
    if (url === '/api/livetracking/positions')
      return Promise.resolve({
        data: {
          data: {
            records: [
              { registrationNumber: 'WB11A1111', provider: null },
              { registrationNumber: 'WB11B2222', provider: 'IALERT' },
            ],
          },
        },
      });
    throw new Error(`Unexpected request: ${url}`);
  });
  render(
    <MemoryRouter>
      <DefLedgerPage />
    </MemoryRouter>,
  );
  await screen.findByText('WB11A1111');
  fireEvent.click(screen.getByRole('combobox', { name: 'Source' }));
  expect(screen.getByRole('option', { name: 'Tata FleetEdge' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: 'Ashok Leyland iALERT' }));
  await waitFor(() => expect(screen.queryByText('WB11A1111')).not.toBeInTheDocument());
  expect(await screen.findByText('WB11B2222')).toBeInTheDocument();
  expect(
    within(screen.getByRole('group', { name: 'Registered vehicles' })).getByText('1'),
  ).toBeInTheDocument();
  expect(
    within(screen.getByRole('group', { name: 'DEF burned' })).getByText('30 L'),
  ).toBeInTheDocument();
  expect(
    apiClient.get.mock.calls
      .filter(([url]) => url === '/api/def-ledger')
      .every(([, config]) => !('source' in config.params)),
  ).toBe(true);
});

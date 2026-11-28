import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BdReport from './BdReport';
const { service } = vi.hoisted(() => ({
  service: { list: vi.fn(), rows: vi.fn(), build: vi.fn(), download: vi.fn() },
}));
vi.mock('../../../services/BdReportService', () => ({
  BdReportService: service,
  BD_REPORT_MANAGER_ROLES: ['OWNER', 'MANAGER'],
}));
vi.mock('../../../utils/session', async (original) => ({
  ...(await original()),
  getOrgId: () => 'org',
  getUserRole: () => 'OWNER',
}));

describe('BD report', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    service.list.mockResolvedValue([{ id: 'a', day: '2026-01-03', fileName: 'a.xlsx' }]);
    service.rows.mockResolvedValue({
      columns: [{ key: 'c1', label: 'DATE' }],
      rows: [{ cells: { c1: '2026-01-02' }, flagged: true, reason: 'Check litres' }],
    });
    service.build.mockResolvedValue({ id: 'a' });
  });
  it('opens the latest report and highlights reasons', async () => {
    render(<BdReport />);
    expect(await screen.findByText('Check litres')).toBeInTheDocument();
    expect(screen.getByLabelText('Day')).toHaveValue('2026-01-03');
    expect(screen.getByText('1 rows · 1 need a look')).toBeInTheDocument();
    expect(screen.getByText('Check litres').closest('tr')).toHaveClass('bd-report__flagged');
  });
  it('rebuilds the selected day and reloads', async () => {
    render(<BdReport />);
    await screen.findByText('Check litres');
    fireEvent.click(screen.getByRole('button', { name: 'Rebuild' }));
    await waitFor(() =>
      expect(service.build).toHaveBeenCalledWith({ kind: 'OIL', day: '2026-01-03' }),
    );
    await waitFor(() => expect(service.rows).toHaveBeenCalledTimes(2));
  });
  it('builds the day at the click of Download and downloads that file', async () => {
    service.build.mockResolvedValue({ id: 'b', fileName: 'b.xlsx' });
    service.download.mockResolvedValue({ blob: new Blob(['x']), fileName: 'b.xlsx' });
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:x');
    globalThis.URL.revokeObjectURL = vi.fn();
    render(<BdReport />);
    await screen.findByText('Check litres');
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() =>
      expect(service.download).toHaveBeenCalledWith('b', { fallbackName: 'b.xlsx' }),
    );
    expect(service.build).toHaveBeenCalledWith({ kind: 'OIL', day: '2026-01-03' });
  });
  it('shows dates as Indian dates, not raw text', async () => {
    service.rows.mockResolvedValue({
      columns: [{ key: 'date', label: 'Date' }],
      rows: [{ cells: { date: '2026-11-28' }, flagged: false, reason: null }],
    });
    render(<BdReport />);
    expect(await screen.findByText('28 Nov 2026')).toBeInTheDocument();
  });
  it('shows a plain empty state for an unbuilt day', async () => {
    service.list.mockResolvedValue([]);
    render(<BdReport />);
    expect(
      await screen.findByText('No report for this day yet — press Rebuild'),
    ).toBeInTheDocument();
  });
});

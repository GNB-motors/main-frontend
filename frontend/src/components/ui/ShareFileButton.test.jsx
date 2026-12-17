import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const build = vi.hoisted(() => vi.fn());
const download = vi.hoisted(() => vi.fn());
vi.mock('../../lib/exportTable', () => ({ buildTableFile: build }));
vi.mock('../../utils/reportCsvExport', () => ({ triggerFileDownload: download }));

const ShareFileButton = (await import('./ShareFileButton')).default;

beforeEach(() => {
  build.mockImplementation(async ({ format }) => ({
    blob: new Blob(['x'], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/x' }),
    filename: `trip-report.${format}`,
  }));
});
afterEach(() => {
  vi.clearAllMocks();
  delete navigator.share;
  delete navigator.canShare;
});

const click = () => {
  render(<ShareFileButton title="Trip report" rows={[{}]} columns={[]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));
};

describe('ShareFileButton', () => {
  it('shares the Excel file', async () => {
    navigator.canShare = () => true;
    navigator.share = vi.fn().mockResolvedValue();
    click();
    await waitFor(() => expect(navigator.share).toHaveBeenCalledTimes(1));
    expect(navigator.share.mock.calls[0][0].files[0].name).toBe('trip-report.xlsx');
    expect(download).not.toHaveBeenCalled();
  });

  it('shares CSV where the browser refuses Excel', async () => {
    navigator.canShare = ({ files }) => files[0].name.endsWith('.csv');
    navigator.share = vi.fn().mockResolvedValue();
    click();
    await waitFor(() => expect(navigator.share).toHaveBeenCalledTimes(1));
    expect(navigator.share.mock.calls[0][0].files[0].name).toBe('trip-report.csv');
  });

  it('downloads the file where nothing can be shared', async () => {
    click();
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(download.mock.calls[0][1]).toBe('trip-report.xlsx');
  });

  it('does nothing more when the person closes the share sheet', async () => {
    navigator.canShare = () => true;
    navigator.share = vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError'));
    click();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Share' })).toBeEnabled());
    expect(download).not.toHaveBeenCalled();
  });
});

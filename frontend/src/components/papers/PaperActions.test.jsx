import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import PaperActions from './PaperActions';

vi.mock('react-toastify', () => ({ toast: { info: vi.fn(), error: vi.fn() } }));

const LINK = {
  url: 'https://files.example/a',
  fileName: 'WB01ZZ0001_RC_a1b2.pdf',
  mimeType: 'application/pdf',
  expiresInSeconds: 3600,
};
const share = () => fireEvent.click(screen.getByRole('button', { name: 'Share' }));

describe('PaperActions', () => {
  const writeText = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('navigator', { clipboard: { writeText: writeText.mockResolvedValue() } });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('x')),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('downloads through the link of the server, which names the file', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<PaperActions getLink={async () => LINK} />);
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(click.mock.contexts[0].href).toBe(LINK.url);
    click.mockRestore();
  });

  it('sends the file itself, with its name, where the device can', async () => {
    const send = vi.fn().mockResolvedValue();
    Object.assign(navigator, { share: send, canShare: () => true });
    render(<PaperActions getLink={async () => LINK} />);
    share();
    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(send.mock.calls[0][0].files[0].name).toBe(LINK.fileName);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the link where the file cannot be shared, and says how long it works', async () => {
    render(<PaperActions getLink={async () => LINK} />);
    share();
    await waitFor(() =>
      expect(toast.info).toHaveBeenCalledWith('Link copied. It works for 1 hour.'),
    );
    expect(writeText).toHaveBeenCalledWith(LINK.url);
  });

  it('does nothing more when the person closes the share sheet', async () => {
    const closed = Object.assign(new Error('closed'), { name: 'AbortError' });
    const send = vi.fn().mockRejectedValue(closed);
    Object.assign(navigator, { share: send, canShare: () => true });
    render(<PaperActions getLink={async () => LINK} />);
    share();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Share' })).toBeEnabled());
    expect(send).toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
  });

  it('says so when there is no link', async () => {
    render(<PaperActions getLink={async () => Promise.reject(new Error('no'))} />);
    share();
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });
});

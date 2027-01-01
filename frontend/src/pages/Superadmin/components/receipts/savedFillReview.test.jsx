import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import apiClient from '../../../../utils/axiosConfig';
import ReceiptApprovalDetailPage from '../ReceiptApprovalDetailPage';
import ReceiptApprovalDrawer from '../ReceiptApprovalDrawer';

const session = vi.hoisted(() => ({ role: 'OWNER' }));
vi.mock('../../../../utils/axiosConfig', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
vi.mock('../../../../utils/session', () => ({ getUserRole: () => session.role }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

/** A fill the system saved on its own, that looks wrong. */
const saved = {
  _id: 'aaaaaaaaaaaaaaaaaaaaaaa1',
  status: 'PUBLISHED',
  confirmedBy: 'AUTO',
  source: 'CHAT_IMPORT',
  vehicleReg: 'WB01AB1234',
  litres: 247.77,
  rate: 100.9,
  amount: 24999.99,
  refillCheck: { unusual: true, reasons: ['Only 40 km were driven since the last fill.'] },
  checks: [{ name: 'KM_MATCH', result: 'fail', detail: 'Says 817 km, the odometer says 40 km.' }],
  chatProof: {
    text: 'B1234 817 km',
    textRead: { truck: 'B1234', km: 817 },
    photoReads: [{ photoId: 'p', kind: 'pump', litres: 247.77 }],
  },
  kmSinceLastFill: { odometer: 40 },
};

const serve = (draft) => apiClient.get.mockResolvedValue({ data: { data: draft } });
const openDrawer = () =>
  render(
    <ReceiptApprovalDrawer
      draftId={saved._id}
      isOpen
      onClose={() => {}}
      onUpdated={() => {}}
      basePath="/approvals/whatsapp"
      navigate={() => {}}
    />,
  );
const openPage = () =>
  render(
    <MemoryRouter initialEntries={[`/approvals/whatsapp/${saved._id}`]}>
      <Routes>
        <Route path="/approvals/whatsapp/:id" element={<ReceiptApprovalDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe.each([
  ['the drawer', openDrawer],
  ['the full page', openPage],
])('a fill the system saved on its own, in %s', (_name, open) => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.role = 'OWNER';
    serve(saved);
    apiClient.post.mockResolvedValue({ data: { data: { ok: true } } });
  });

  it('says who saved it and what looks wrong, without opening anything', async () => {
    open();
    const verdict = await screen.findByRole('region', { name: 'Where this receipt stands' });
    expect(verdict).toHaveTextContent('Saved automatically. No person checked it.');
    expect(verdict).toHaveTextContent('Only 40 km were driven since the last fill.');
    expect(verdict).toHaveTextContent('Says 817 km, the odometer says 40 km.');
    expect(screen.queryByText(/High Confidence|Approved by/)).toBeNull();
  });

  it('puts the message, the photo and our data side by side', async () => {
    open();
    const table = await screen.findByRole('table', { name: 'Message, photo and our data' });
    expect(screen.getByText('Key facts')).toBeVisible();
    const km = within(table).getByRole('rowheader', { name: 'Km run' }).closest('tr');
    expect(km).toHaveTextContent('817 km');
    expect(km).toHaveTextContent('777 km apart');
  });

  it('shows no form, because nothing in it could be saved', async () => {
    open();
    await screen.findByText('Proof from the chat');
    expect(screen.queryByText('Check the fill before you approve it')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText('Key field')).toBeNull();
    expect(screen.queryByText('Needed before approving')).toBeNull();
  });

  it('asks before it takes the fill out of the totals', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Not a fill' }));
    const question = screen.getByRole('alertdialog', { name: /out of the totals/ });
    expect(question).toHaveTextContent('counts in the fuel, cost and mileage of WB01AB1234');
    expect(apiClient.post).not.toHaveBeenCalled();

    fireEvent.click(within(question).getByRole('button', { name: 'Remove this fill' }));
    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith(
        `/api/whatsapp/admin/drafts/${saved._id}/reject`,
        { reason: undefined },
      ),
    );
  });

  it('keeps the question open and says why when the server refuses', async () => {
    apiClient.post.mockRejectedValue({
      response: { status: 409, data: { message: 'This month is already closed.' } },
    });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Not a fill' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove this fill' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This month is already closed.');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('offers it to nobody the server would refuse', async () => {
    session.role = 'SUPER_ADMIN';
    open();
    await screen.findByText('Proof from the chat');
    expect(screen.queryByRole('button', { name: 'Not a fill' })).toBeNull();
  });

  it('offers a retry when the receipt does not load', async () => {
    apiClient.get.mockRejectedValueOnce({ response: { status: 500, data: {} } });
    open();
    expect(await screen.findByText('This receipt did not load')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Proof from the chat')).toBeInTheDocument();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import LanguageContext from '../../contexts/languageContext';
import { languageOf } from '../../i18n/languages';
import BranchService from '../../services/branchService';
import PapersService from './PapersService';
import PapersPage from './PapersPage';

vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('./PapersService', () => ({
  default: { wholeBoard: vi.fn(), history: vi.fn(), runAction: vi.fn() },
}));
vi.mock('../../services/branchService', () => ({ default: { listBranches: vi.fn() } }));

const inMinutes = (minutes) => new Date(Date.now() + minutes * 60000).toISOString();
const step = (code, over = {}) => ({
  code,
  label: code,
  method: 'POST',
  path: `/x/${code}`,
  ...over,
});
const paper = (over = {}) => ({
  id: 'p1',
  kind: 'EWB_EXPIRY',
  state: 'AT_RISK',
  rung: 1,
  deadlineAt: inMinutes(45),
  vehicleReg: 'WB01ZZ0001',
  loadId: 'L1',
  number: '331200001111',
  label: 'e-way bill',
  eta: { status: 'UNKNOWN', p50At: null, p90At: null, reason: 'no recent position' },
  autopilot: { started: false, reason: 'no portal login yet' },
  actions: [step('EXTEND_EWB')],
  why: '',
  ...over,
});
const board = (...items) => PapersService.wholeBoard.mockResolvedValue({ items, asOf: null });

const renderPage = (url = '/papers', lang = 'en') =>
  render(
    <LanguageContext.Provider value={{ lang, language: languageOf(lang), setLanguage: () => {} }}>
      <MemoryRouter initialEntries={[url]}>
        <PapersPage />
      </MemoryRouter>
    </LanguageContext.Provider>,
  );
const openPaper = async (truck = 'WB01ZZ0001') => {
  fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^Open .*${truck}`) }));
  return screen.findByRole('dialog');
};

beforeEach(() => {
  vi.clearAllMocks();
  board();
  BranchService.listBranches.mockResolvedValue([
    { _id: 'b1', name: 'Kolkata' },
    { _id: 'b2', name: 'Asansol' },
  ]);
  PapersService.history.mockResolvedValue({ events: [] });
  PapersService.runAction.mockResolvedValue({ status: 'OK' });
});

describe('PapersPage', () => {
  it('opens on the papers that need a person, with the quiet ones a tab away', async () => {
    board(
      paper(),
      paper({ id: 'p2', vehicleReg: 'WB01ZZ0002', state: 'ON_TRACK', deadlineAt: inMinutes(300) }),
    );
    renderPage();

    expect(await screen.findByText('45 min left')).toBeInTheDocument();
    expect(screen.queryByText('WB01ZZ0002')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Needs you/ })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: /On track/ }));
    expect(screen.getByText('WB01ZZ0002')).toBeInTheDocument();
    expect(screen.queryByText('WB01ZZ0001')).not.toBeInTheDocument();
  });

  it('says nothing is being watched when the board is empty', async () => {
    renderPage();
    expect(await screen.findByText('No papers to watch yet')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('finds a paper by its number, and says so when none matches', async () => {
    board(paper(), paper({ id: 'p2', vehicleReg: 'WB01ZZ0002', number: '9999' }));
    renderPage();
    const search = await screen.findByLabelText('Search');
    fireEvent.change(search, { target: { value: '9999' } });
    expect(screen.getByText('WB01ZZ0002')).toBeInTheDocument();
    expect(screen.queryByText('WB01ZZ0001')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'nothing' } });
    expect(screen.getByText('No paper matches your filters')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('WB01ZZ0001')).toBeInTheDocument();
  });

  it('asks the server for the location in the link', async () => {
    renderPage('/papers?branch=b2');
    await waitFor(() =>
      expect(PapersService.wholeBoard).toHaveBeenCalledWith({ branchId: 'b2' }, expect.anything()),
    );
  });

  it('opens a paper with why it is there and what already happened to it', async () => {
    board(paper());
    PapersService.history.mockResolvedValue({
      events: [
        {
          at: '2026-12-05T09:00:00Z',
          type: 'RUNG',
          rung: 1,
          channel: 'push+whatsapp',
          to: '2 people, sms: not part of this rung',
          text: 'the truck may be late',
        },
      ],
    });
    renderPage();

    const sheet = within(await openPaper());
    expect(PapersService.history).toHaveBeenCalledWith('p1', expect.anything());
    expect(sheet.getByText(/cannot tell if the truck will make it/)).toBeInTheDocument();
    expect(sheet.getByText(/No portal login yet/)).toBeInTheDocument();
    expect(await sheet.findByText('Reminder 1 sent')).toBeInTheDocument();
    expect(sheet.getByText('App and WhatsApp · People told: 2')).toBeInTheDocument();
  });

  it('extends a bill from its row without opening the paper', async () => {
    board(paper());
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Extend the bill' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(PapersService.runAction.mock.calls[0][0].code).toBe('EXTEND_EWB');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(PapersService.wholeBoard).toHaveBeenCalledTimes(2);
  });

  it('shows a refusal of the portal as a refusal', async () => {
    board(paper());
    PapersService.runAction.mockResolvedValue({ status: 'FAILED', message: 'Portal said no.' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Extend the bill' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Portal said no.'));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('asks for a reason before a bill is rejected, and sends the reason', async () => {
    board(paper({ kind: 'EWB_REJECT_WINDOW', actions: [step('ACCEPT_EWB'), step('REJECT_EWB')] }));
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Accept or reject' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reject the bill' }));

    const reason = await screen.findByLabelText('Reason');
    const form = within(reason.closest('form'));
    const confirm = form.getByRole('button', { name: 'Reject the bill' });
    expect(form.getByText(/331200001111/)).toBeInTheDocument();
    expect(confirm).toBeDisabled();
    fireEvent.change(reason, { target: { value: 'short-loaded' } });
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(PapersService.runAction).toHaveBeenCalledWith(
        expect.objectContaining({ code: 'REJECT_EWB' }),
        { reason: 'short-loaded' },
      ),
    );
  });

  it('never records a POD on one click: it asks when the POD came in first', async () => {
    board(paper({ kind: 'POD_MISSING', deadlineAt: inMinutes(-60), actions: [step('ASK_POD')] }));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Record the POD' }));
    expect(await screen.findByLabelText('Received on')).toBeInTheDocument();
    expect(PapersService.runAction).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(PapersService.runAction).toHaveBeenCalled());
    expect(PapersService.runAction.mock.calls[0][1]).toEqual({ receivedAt: expect.any(String) });
  });

  it('keeps the form, and what was typed, when the server says no', async () => {
    board(paper({ kind: 'ETP_EXPIRY', actions: [step('MARK_EXTENDED')] }));
    PapersService.runAction.mockRejectedValue({ status: 400, message: 'That pass is closed.' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Enter new end time' }));
    const input = await screen.findByLabelText('New end time');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter the new end time.');

    fireEvent.change(input, { target: { value: '2099-01-01T10:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('That pass is closed.'),
    );
    expect(input).toHaveValue('2099-01-01T10:00');
  });

  it('offers to try again when the board could not be read', async () => {
    PapersService.wholeBoard.mockRejectedValueOnce({ status: 500 });
    renderPage();
    expect(await screen.findByText('Could not load the papers')).toBeInTheDocument();
    board(paper());
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('WB01ZZ0001')).toBeInTheDocument();
  });

  it('a server that does not serve papers yet is not an error', async () => {
    PapersService.wholeBoard.mockRejectedValue({ status: 404 });
    renderPage();
    expect(await screen.findByText('Not available yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('reads in the language of the app', async () => {
    board(paper());
    renderPage('/papers', 'hinglish');
    expect(await screen.findByText('45 min bache')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bill ka time badhao' })).toBeInTheDocument();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import SenderField from './SenderField';
import { ReceiptApprovalService } from '../ReceiptApprovalService';
import { senderOf, uploadedByLine } from './sender';

vi.mock('../ReceiptApprovalService', () => ({
  ReceiptApprovalService: { setDraftSender: vi.fn() },
}));

const chat = (senderPerson, over = {}) => ({
  _id: 'draft-1',
  source: 'CHAT_IMPORT',
  sender: '🚚 ✨',
  senderPerson,
  ...over,
});
const UNNAMED = { name: '🚚 ✨', whatsappName: '🚚 ✨', source: 'WHATSAPP' };
const NAMED = { name: 'Test Driver', whatsappName: '🚚 ✨', source: 'SET' };

describe('who uploaded a receipt', () => {
  it('says a WhatsApp name is a WhatsApp name, and a person is a person', () => {
    expect(uploadedByLine(chat(UNNAMED))).toBe('WhatsApp sender: 🚚 ✨');
    expect(uploadedByLine(chat(NAMED))).toBe('Uploaded by Test Driver');
    expect(uploadedByLine(chat({ ...NAMED, source: 'EMPLOYEE' }))).toBe('Uploaded by Test Driver');
  });

  it('works with a backend that does not send the person yet', () => {
    expect(uploadedByLine(chat(undefined))).toBe('WhatsApp sender: 🚚 ✨');
    expect(uploadedByLine(chat(undefined, { sender: 'unknown' }))).toBe('Uploader unknown');
  });

  it('names the user of a guided receipt', () => {
    expect(senderOf({ userId: { firstName: 'Test', lastName: 'Manager' } })).toMatchObject({
      name: 'Test Manager',
      known: true,
    });
  });
});

describe('SenderField', () => {
  beforeEach(() => vi.clearAllMocks());

  it('saves who a WhatsApp name is and hands the answer back', async () => {
    ReceiptApprovalService.setDraftSender.mockResolvedValue({ senderPerson: NAMED });
    const onNamed = vi.fn();
    render(<SenderField draft={chat(UNNAMED)} onNamed={onNamed} />);

    fireEvent.click(screen.getByRole('button', { name: 'Say who this is' }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Name of this person'), {
      target: { value: ' Test Driver ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onNamed).toHaveBeenCalledWith(NAMED));
    expect(ReceiptApprovalService.setDraftSender).toHaveBeenCalledWith('draft-1', 'Test Driver');
  });

  it('keeps what was typed when the name was not saved', async () => {
    ReceiptApprovalService.setDraftSender.mockRejectedValue(new Error('Network Error'));
    render(<SenderField draft={chat(UNNAMED)} onNamed={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Say who this is' }));
    fireEvent.change(screen.getByLabelText('Name of this person'), {
      target: { value: 'Test Driver' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The name was not saved');
    expect(screen.getByLabelText('Name of this person')).toHaveValue('Test Driver');
  });

  it('keeps the WhatsApp name in the tooltip of a named sender', () => {
    render(<SenderField draft={chat(NAMED)} onNamed={vi.fn()} />);
    expect(screen.getByText('Test Driver')).toHaveAttribute('title', 'WhatsApp name: 🚚 ✨');
    expect(screen.getByRole('button', { name: 'Change name' })).toBeInTheDocument();
  });

  it('offers nothing to name for an employee or a guided receipt', () => {
    const { rerender } = render(
      <SenderField draft={chat({ ...NAMED, source: 'EMPLOYEE' })} onNamed={vi.fn()} />,
    );
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<SenderField draft={{ _id: 'g', userId: { firstName: 'Test' } }} onNamed={vi.fn()} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

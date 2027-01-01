import { describe, expect, it } from 'vitest';
import { canRemoveSaved, savedByText, stateOf, verdictOf } from './receiptState';

const chat = (over) => ({ source: 'CHAT_IMPORT', ...over });

describe('where a receipt stands', () => {
  it.each([
    [chat({ status: 'READY' }), 'Waiting for you'],
    [chat({ status: 'PUBLISHED', confirmedBy: 'AUTO' }), 'Saved automatically'],
    [chat({ status: 'PUBLISHED', confirmedBy: 'u1' }), 'Approved by a person'],
    [{ status: 'PUBLISHED' }, 'Approved by a person'],
    [chat({ status: 'REJECTED' }), 'Not a fill'],
    [{ status: 'REJECTED' }, 'Rejected'],
    [{ status: 'CLEARED' }, 'Closed'],
    [{ status: 'CLEARED', clearNote: 'Already received on 3 Nov' }, 'Already received'],
  ])('says it in plain words', (row, words) => {
    expect(stateOf(row).label).toBe(words);
  });

  it('never says "Approved by" for a fill no person checked', () => {
    const row = chat({ status: 'PUBLISHED', confirmedBy: 'AUTO' });
    expect(savedByText(row)).toBe('Saved automatically. No person checked it.');
    expect(verdictOf(row)).not.toMatch(/Approved/);
  });

  it('names the person when the server sent the name, and never a dash', () => {
    expect(
      savedByText({ status: 'PUBLISHED', publishedBy: { firstName: 'Asif', lastName: 'Khan' } }),
    ).toBe('Approved by Asif Khan.');
    expect(savedByText({ status: 'PUBLISHED', publishedBy: '6a60' })).toBe('Approved by a person.');
  });

  it('says a receipt that is not saved is outside the totals', () => {
    expect(verdictOf(chat({ status: 'REJECTED', rejectReason: 'A tyre photo' }))).toBe(
      'Not a fill. It is not in the fuel totals. A tyre photo',
    );
    expect(savedByText({ status: 'READY' })).toBeNull();
  });
});

describe('who may take a saved fill out of the totals', () => {
  const auto = chat({ status: 'PUBLISHED', confirmedBy: 'AUTO' });
  it('is an owner or a manager, for a chat fill the system saved', () => {
    expect(canRemoveSaved(auto, 'OWNER')).toBe(true);
    expect(canRemoveSaved(auto, 'MANAGER')).toBe(true);
    expect(canRemoveSaved(auto, 'SUPER_ADMIN')).toBe(false);
    expect(canRemoveSaved({ ...auto, confirmedBy: 'u1' }, 'OWNER')).toBe(false);
    expect(canRemoveSaved({ ...auto, status: 'READY' }, 'OWNER')).toBe(false);
    expect(canRemoveSaved({ ...auto, source: 'BOT' }, 'OWNER')).toBe(false);
  });
});

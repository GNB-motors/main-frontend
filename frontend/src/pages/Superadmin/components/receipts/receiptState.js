/** Where a receipt stands, in the words a person uses. Pure. */
import { isChatRow } from './chatDraft';
import { fmtDate } from './receiptFormat';

/** What `confirmedBy` says when the system saved a fill and no person checked it. */
const AUTO = 'AUTO';

/** Only these roles may take back a saved chat fill (the server's own rule). */
const REVIEW_ROLES = ['OWNER', 'MANAGER'];

export const isAutoSaved = (row) => row?.status === 'PUBLISHED' && row?.confirmedBy === AUTO;

/** `{ label, badge }`: the word of the state, and the class of its badge. */
export const stateOf = (row) => {
  switch (row?.status) {
    case 'READY':
      return { label: 'Waiting for you', badge: 'ra-badge--ready' };
    case 'PUBLISHING':
      return { label: 'Being saved', badge: 'ra-badge--ready' };
    case 'PUBLISHED':
      return isAutoSaved(row)
        ? { label: 'Saved automatically', badge: 'ra-badge--auto' }
        : { label: 'Approved by a person', badge: 'ra-badge--published' };
    case 'REJECTED':
      return {
        label: isChatRow(row) ? 'Not a fill' : 'Rejected',
        badge: 'ra-badge--rejected',
      };
    default:
      return {
        label: /already received/i.test(row?.clearNote || '') ? 'Already received' : 'Closed',
        badge: 'ra-badge--cleared',
      };
  }
};

/** The name of the person who approved, when the server sent it. */
const approverOf = (row) =>
  [row?.publishedBy?.firstName, row?.publishedBy?.lastName].filter(Boolean).join(' ');

/** Who saved the fill and when, in one sentence. Null when it is not saved. */
export const savedByText = (row) => {
  if (row?.status !== 'PUBLISHED') return null;
  const on = row.publishedAt ? ` on ${fmtDate(row.publishedAt)}` : '';
  if (isAutoSaved(row)) return `Saved automatically${on}. No person checked it.`;
  return `Approved by ${approverOf(row) || 'a person'}${on}.`;
};

/** The one sentence at the top of an open receipt. */
export const verdictOf = (row) => {
  if (row?.status === 'READY') return 'Waiting for you. It is not in the fuel totals yet.';
  const saved = savedByText(row);
  if (saved) return saved;
  const note = row?.status === 'REJECTED' ? row?.rejectReason : row?.clearNote;
  return `${stateOf(row).label}. It is not in the fuel totals.${note ? ` ${note}` : ''}`;
};

/** May this person take a saved fill out of the totals again? */
export const canRemoveSaved = (row, role) =>
  isChatRow(row) && isAutoSaved(row) && REVIEW_ROLES.includes(role);

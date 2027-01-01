/** The views of the inbox, and what each one asks the server for. Pure. */

const SAVED_VIEWS = [
  { key: 'AUTO', label: 'Saved automatically', params: { status: 'PUBLISHED', savedBy: 'AUTO' } },
  {
    key: 'PERSON',
    label: 'Approved by a person',
    params: { status: 'PUBLISHED', savedBy: 'PERSON' },
  },
];
/** A server that cannot tell the two kinds of saved fill apart gets one view for both. */
const ALL_SAVED = { key: 'PUBLISHED', label: 'Saved', params: { status: 'PUBLISHED' } };

/** Did the server answer, and without the automatic count? */
export const isOldServer = (counts) => counts?.PUBLISHED != null && counts.AUTO_SAVED == null;

export const inboxViews = (counts) => [
  { key: 'READY', label: 'Needs you', params: { status: 'READY' } },
  ...(isOldServer(counts) ? [ALL_SAVED] : SAVED_VIEWS),
  { key: 'REJECTED', label: 'Not a fill', params: { status: 'REJECTED' } },
  { key: 'CLEARED', label: 'Closed', params: { status: 'CLEARED' } },
  { key: 'ALL', label: 'All', params: { status: 'ALL' } },
];

/** How many rows a view holds; null when the server did not say. */
export const viewCount = (key, counts) => {
  if (key === 'AUTO') return counts?.AUTO_SAVED ?? null;
  if (key === 'PERSON')
    return counts?.AUTO_SAVED != null && counts.PUBLISHED != null
      ? counts.PUBLISHED - counts.AUTO_SAVED
      : null;
  return counts?.[key] ?? null;
};

/** The query of a view. A key that is a plain status asks for that status. */
export const viewParams = (key) =>
  SAVED_VIEWS.find((view) => view.key === key)?.params ?? { status: key };

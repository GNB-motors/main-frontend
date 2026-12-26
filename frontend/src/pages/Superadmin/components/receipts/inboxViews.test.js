import { describe, expect, it } from 'vitest';
import { inboxViews, viewCount, viewParams } from './inboxViews';

const counts = { READY: 0, PUBLISHED: 289, REJECTED: 24, CLEARED: 574, AUTO_SAVED: 276 };

describe('the views of the inbox', () => {
  it('keeps the fills the system saved apart from the ones a person approved', () => {
    expect(inboxViews(counts).map((view) => view.label)).toEqual([
      'Needs you',
      'Saved automatically',
      'Approved by a person',
      'Not a fill',
      'Closed',
      'All',
    ]);
    expect(viewCount('AUTO', counts)).toBe(276);
    expect(viewCount('PERSON', counts)).toBe(13);
    expect(viewCount('READY', counts)).toBe(0);
    expect(viewCount('ALL', counts)).toBeNull();
  });

  it('asks the server for exactly the view', () => {
    expect(viewParams('READY')).toEqual({ status: 'READY' });
    expect(viewParams('AUTO')).toEqual({ status: 'PUBLISHED', savedBy: 'AUTO' });
    expect(viewParams('PERSON')).toEqual({ status: 'PUBLISHED', savedBy: 'PERSON' });
  });

  it('shows one saved view when the server cannot split them', () => {
    const old = { READY: 1, PUBLISHED: 289 };
    expect(inboxViews(old).map((view) => view.key)).toEqual([
      'READY',
      'PUBLISHED',
      'REJECTED',
      'CLEARED',
      'ALL',
    ]);
    expect(viewCount('PERSON', old)).toBeNull();
    // Before the first answer nothing is known about the server.
    expect(inboxViews({})).toHaveLength(6);
  });
});

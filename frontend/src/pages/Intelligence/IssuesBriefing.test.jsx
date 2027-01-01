import { expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import IssuesBriefing from './IssuesBriefing';
import { briefingFromIssues } from './issuesBriefingModel';

const silent = (reg, firstSeenAt) => ({
  id: reg,
  kind: 'NO_DATA',
  severity: 'act',
  registrationNumber: reg,
  firstSeenAt,
  lastSeenAt: '2026-12-24T23:40:00Z',
  action: { kind: 'CALL_DEALER', label: 'Check the tracker’s power and SIM', to: null },
});
const account = {
  id: 'acc',
  kind: 'ACCOUNT_DISCONNECTED',
  severity: 'act',
  registrationNumber: 'BR44GB1162',
  accountName: 'Main account',
  firstSeenAt: '2026-12-24T04:39:00Z',
  lastSeenAt: '2026-12-24T23:40:00Z',
  action: {
    kind: 'RECONNECT',
    label: 'Reconnect the account',
    to: '/settings/fleetedge-accounts?account=abc',
  },
};
const watch = { id: 'w', kind: 'GPS_FROZEN', severity: 'watch', registrationNumber: 'WB11F0162' };

const show = (items, props = {}) => {
  const onFilter = vi.fn();
  render(
    <MemoryRouter>
      <IssuesBriefing briefing={briefingFromIssues(items)} onFilter={onFilter} {...props} />
    </MemoryRouter>,
  );
  return onFilter;
};

it('names each truck and account that needs the owner, since when, and the next step', () => {
  const onFilter = show([silent('WB11F4562', '2026-12-20T19:19:55Z'), account, watch], {
    checkedAt: '2026-12-24T23:40:00Z',
  });

  const rows = screen.getAllByRole('listitem');
  expect(rows).toHaveLength(2);
  // The account comes first, by its own name and not by one of its trucks.
  expect(rows[0]).toHaveTextContent('Main account');
  expect(rows[0]).not.toHaveTextContent('BR44GB1162');
  expect(screen.getByRole('link', { name: /Reconnect the account/ })).toHaveAttribute(
    'href',
    '/settings/fleetedge-accounts?account=abc',
  );
  expect(rows[1]).toHaveTextContent('WB11F4562');
  expect(rows[1]).toHaveTextContent(/since 21 Dec/);
  expect(rows[1]).toHaveTextContent('Check the tracker’s power and SIM');
  expect(screen.getByText(/Trucks checked 25 Dec/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /^Needs you/ }));
  expect(onFilter).toHaveBeenLastCalledWith('act');
  fireEvent.click(screen.getByRole('button', { name: /^Watch/ }));
  expect(onFilter).toHaveBeenLastCalledWith('watch');
});

it('keeps the list short and offers the rest', () => {
  const onFilter = show(
    Array.from({ length: 8 }, (_, i) => silent(`WB11F010${i}`, '2026-12-20T19:19:55Z')),
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
  fireEvent.click(screen.getByRole('button', { name: 'See 3 more' }));
  expect(onFilter).toHaveBeenCalledWith('act');
});

it('says so when nothing needs the owner', () => {
  show([watch]);
  expect(screen.getByText('Nothing needs you right now.')).toBeInTheDocument();
});

import { describe, expect, it } from 'vitest';
import {
  canViewWheelseyeAccounts,
  linkedByText,
  silenceText,
  wheelseyeActionNote,
  wheelseyeAccountTitle,
  wheelseyeBadge,
  wheelseyeRows,
} from './wheelseyeAccountsModel.js';

describe('wheelseyeAccountsModel', () => {
  it('unwraps the envelope and tolerates junk', () => {
    expect(wheelseyeRows({ status: 'success', data: [{ accountId: 'a' }] })).toEqual([
      { accountId: 'a' },
    ]);
    expect(wheelseyeRows([{ accountId: 'b' }])).toEqual([{ accountId: 'b' }]);
    expect(wheelseyeRows(null)).toEqual([]);
    expect(wheelseyeRows({ data: 'x' })).toEqual([]);
  });

  it('titles an account by name, else by its WheelsEye id', () => {
    expect(wheelseyeAccountTitle({ friendlyName: ' BD WE ', externalAccountId: '65443' })).toBe(
      'BD WE',
    );
    expect(wheelseyeAccountTitle({ externalAccountId: '65443' })).toBe('WheelsEye account 65443');
    expect(wheelseyeAccountTitle({})).toBe('WheelsEye account');
  });

  it('badges admin state first, then the link state', () => {
    expect(wheelseyeBadge({ accountStatus: 'DISABLED', connection: 'CONNECTED' }).label).toBe(
      'Disabled by admin',
    );
    expect(wheelseyeBadge({ accountStatus: 'ACTIVE', connection: 'CONNECTED' })).toEqual({
      label: 'Connected',
      tone: 'ok',
    });
    expect(wheelseyeBadge({ accountStatus: 'ACTIVE', connection: 'NEEDS_REAUTH' }).tone).toBe(
      'crit',
    );
    expect(wheelseyeBadge({ accountStatus: 'AUTH_FAILED', connection: 'CONNECTED' }).tone).toBe(
      'crit',
    );
    expect(wheelseyeBadge({ accountStatus: 'ACTIVE', connection: 'DISCONNECTED' }).label).toBe(
      'Not connected',
    );
  });

  it('a connected account silent for an hour is not shown as connected', () => {
    const now = Date.parse('2026-12-08T14:00:00Z');
    const row = (lastDataAt) => ({ accountStatus: 'ACTIVE', connection: 'CONNECTED', lastDataAt });
    expect(wheelseyeBadge(row('2026-12-08T13:50:00Z'), now)).toEqual({
      label: 'Connected',
      tone: 'ok',
    });
    expect(wheelseyeBadge(row('2026-12-08T04:00:00Z'), now)).toEqual({
      label: 'No data for 10 h',
      tone: 'crit',
      silent: true,
    });
    expect(wheelseyeActionNote(row('2026-12-08T04:00:00Z'), now)).toMatch(
      /^WheelsEye stopped sending 10 h ago..*sign in again.$/,
    );
    // Never sent anything: unknown, not "silent".
    expect(wheelseyeBadge(row(null), now).label).toBe('Connected');
    expect(silenceText(45)).toBe('45 min');
    expect(silenceText(60 * 24 * 3)).toBe('3 days');
  });

  it('says who linked it', () => {
    expect(linkedByText({ linkedBy: [] })).toBeNull();
    expect(linkedByText({ linkedBy: [{ name: null }] })).toBeNull();
    expect(linkedByText({ linkedBy: [{ name: 'Ravi' }] })).toBe('Linked by Ravi');
    expect(linkedByText({ linkedBy: [{ name: 'Ravi' }, { name: 'Dev' }] })).toBe(
      'Linked by Ravi and 1 other',
    );
    expect(linkedByText({ linkedBy: [{ name: 'Ravi' }, { name: 'Dev' }, { name: 'X' }] })).toBe(
      'Linked by Ravi and 2 others',
    );
  });

  it('lets owners and managers see the accounts', () => {
    expect(canViewWheelseyeAccounts('owner')).toBe(true);
    expect(canViewWheelseyeAccounts('MANAGER')).toBe(true);
    expect(canViewWheelseyeAccounts('DRIVER')).toBe(false);
  });
});

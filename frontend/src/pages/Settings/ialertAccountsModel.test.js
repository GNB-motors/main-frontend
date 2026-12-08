import { describe, expect, it } from 'vitest';
import {
  canViewIalertAccounts,
  connectionBadge,
  ialertStatusForAccount,
  planFleetTotal,
  planPhrases,
  statusRows,
  syncErrorText,
} from './ialertAccountsModel.js';

describe('ialertAccountsModel', () => {
  it('matches legacy portal owner ids to iALERT sessions across account collections', () => {
    const rows = [
      { accountId: 'other', externalAccountId: '111111', status: 'ACTIVE' },
      { accountId: 'ialert-account', externalAccountId: '299314', status: 'ACTIVE' },
    ];
    const portal = { _id: 'legacy-portal-account', externalAccountId: 'ialert:299314' };
    expect(ialertStatusForAccount(rows, portal)).toBe(rows[1]);
    expect(ialertStatusForAccount(rows, { _id: 'other' })).toBe(rows[0]);
    expect(ialertStatusForAccount(rows, { externalAccountId: 'ialert:222222' })).toBeNull();
    expect(ialertStatusForAccount(null, portal)).toBeNull();
    expect(ialertStatusForAccount([{}], {})).toBeNull();
  });

  it('unwraps the API envelope', () => {
    const rows = [{ accountId: 'a' }];
    expect(statusRows({ status: 'success', data: rows })).toBe(rows);
    expect(statusRows(rows)).toBe(rows);
    expect(statusRows({ status: 'success', data: null })).toEqual([]);
    expect(statusRows(undefined)).toEqual([]);
  });

  it('maps session and account state to one badge', () => {
    expect(connectionBadge({ status: 'ACTIVE', accountStatus: 'ACTIVE' })).toEqual({
      label: 'Connected',
      tone: 'ok',
    });
    expect(connectionBadge({ status: 'NEEDS_REAUTH', canSelfRenew: true })).toEqual({
      label: 'Renewing',
      tone: 'warn',
    });
    expect(connectionBadge({ status: 'NEEDS_REAUTH', canSelfRenew: false }).label).toBe(
      'Reconnect needed',
    );
    expect(connectionBadge({ status: 'ACTIVE', accountStatus: 'AUTH_FAILED' }).label).toBe(
      'Reconnect needed',
    );
    expect(connectionBadge({ status: 'ACTIVE', accountStatus: 'DISABLED' }).label).toBe(
      'Disabled by admin',
    );
  });

  it('reads plan buckets as vehicle counts, never as flags', () => {
    expect(planPhrases({ expired: 0, next15: 2, next30: 5 }).map((p) => p.text)).toEqual([
      '2 vehicles expire within 15 days',
      '5 vehicles expire within 30 days',
    ]);
    expect(planPhrases({ expired: 1, next15: 0, next30: 0 })).toEqual([
      { text: '1 vehicle expired', tone: 'crit' },
    ]);
    expect(planPhrases({ expired: null, next15: null, next30: null })).toEqual([]);
    expect(planPhrases(null)).toEqual([]);
  });

  it('mirrors the backend role gate', () => {
    expect(canViewIalertAccounts('OWNER')).toBe(true);
    expect(canViewIalertAccounts('manager')).toBe(true);
    expect(canViewIalertAccounts('SUPER_ADMIN')).toBe(true);
    expect(canViewIalertAccounts('DRIVER')).toBe(false);
    expect(canViewIalertAccounts(null)).toBe(false);
  });

  it('never surfaces the raw error text', () => {
    const raw = '<script>x</script> upstream 500 at /apiv1/list/vehicle';
    expect(syncErrorText({ lastErrorMessage: raw })).not.toContain('apiv1');
    expect(syncErrorText({ lastErrorMessage: raw })).toMatch(/last sync failed/i);
    expect(syncErrorText({ lastErrorMessage: null })).toBeNull();
  });

  it('takes the fleet total from the fleetCount object', () => {
    expect(planFleetTotal({ fleetCount: { ialert: 5, nonialert: 0, total: 5 } })).toBe(5);
    expect(planFleetTotal({ fleetCount: { total: null } })).toBeNull();
    expect(planFleetTotal(null)).toBeNull();
  });
});

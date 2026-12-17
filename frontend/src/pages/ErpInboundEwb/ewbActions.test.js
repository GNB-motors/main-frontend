import { describe, it, expect } from 'vitest';
import {
  canExtend,
  canReject,
  isRejectWindowOpen,
  partiesText,
  pulledText,
  rejectCountdownText,
  roleChips,
  transporterText,
} from './ewbActions';

const NOW = new Date('2026-12-05T10:00:00Z').getTime();
const inHours = (hours) => new Date(NOW + hours * 3600000).toISOString();

describe('ewbActions', () => {
  it('says which side of the bill we are on', () => {
    const chips = roleChips({ roles: ['FROM_GSTIN', 'TRANSPORTER'] });
    expect(chips.map((chip) => chip.label)).toEqual(['From us', 'We carry it']);
    expect(roleChips({}).length).toBe(0);
  });

  it('counts the reject window down instead of guessing it', () => {
    expect(rejectCountdownText(inHours(5), NOW)).toMatch(/closes in/);
    expect(rejectCountdownText(inHours(-1), NOW)).toBe('the window is closed');
    expect(rejectCountdownText(null)).toBe('');
  });

  it('lets a rejection only while the window is open', () => {
    expect(isRejectWindowOpen({ rejectBy: inHours(5) }, NOW)).toBe(true);
    expect(canReject({ rejectBy: inHours(5) }, NOW)).toBe(true);
    expect(canReject({ rejectBy: inHours(-1) }, NOW)).toBe(false);
    expect(canReject({ rejectBy: inHours(5), reject: { allowed: false } }, NOW)).toBe(false);
    expect(canReject({}, NOW)).toBe(false);
  });

  it('extends only when the backend says it can', () => {
    expect(canExtend({ extend: true })).toBe(true);
    expect(canExtend({ extend: { allowed: true } })).toBe(true);
    expect(canExtend({ extend: { allowed: false } })).toBe(false);
    expect(canExtend({})).toBe(false);
  });

  it('names the parties, the transporter and where the bill came from', () => {
    expect(partiesText({ fromGstin: '19AAAA', toGstin: '19BBBB' })).toBe('19AAAA → 19BBBB');
    expect(partiesText({})).toBe('');
    expect(transporterText({ transporterId: 'TRANS123' })).toBe('Transporter TRANS123');
    expect(pulledText({ pulledAs: 'owner' })).toBe('Pulled as owner');
  });
});

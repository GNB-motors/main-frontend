import { describe, it, expect } from 'vitest';
import {
  KIND_LABELS,
  actionResultText,
  autopilotText,
  countdownText,
  etaText,
  groupsOf,
  isLoud,
  isRejectAction,
  kindLabel,
  stateLabel,
  stateTone,
  whyText,
} from './papersModel';

const NOW = new Date('2026-12-05T10:00:00Z').getTime();
const inMinutes = (minutes) => new Date(NOW + minutes * 60000).toISOString();

describe('papersModel', () => {
  it('keeps a paper that will make it quiet — only two states shout', () => {
    expect(isLoud('ON_TRACK')).toBe(false);
    expect(isLoud('ACTED')).toBe(false);
    expect(isLoud('AT_RISK')).toBe(true);
    expect(isLoud('EXPIRED')).toBe(true);
    expect(stateTone('ON_TRACK')).toBe('good');
    expect(stateTone('AT_RISK')).toBe('watch');
    expect(stateTone('EXPIRED')).toBe('bad');
  });

  it('names kinds and states in the owner’s words', () => {
    expect(kindLabel('ETP_EXPIRY')).toBe(KIND_LABELS.ETP_EXPIRY);
    expect(stateLabel('AT_RISK')).toBe('Will not make it');
    expect(stateLabel('A_NEW_STATE')).toBe('A NEW STATE');
  });

  it('counts down in words and never reads as zero', () => {
    expect(countdownText(null, NOW)).toBe('no deadline');
    expect(countdownText('not-a-date', NOW)).toBe('no deadline');
    expect(countdownText(inMinutes(45), NOW)).toBe('in 45 min');
    expect(countdownText(inMinutes(-12), NOW)).toBe('12 min ago');
    expect(countdownText(inMinutes(130), NOW)).toBe('in 2 h 10 min');
  });

  it('says plainly when the arrival cannot be measured', () => {
    const unknown = etaText({ status: 'UNKNOWN' }, NOW);
    expect(unknown.unknown).toBe(true);
    expect(unknown.main).toMatch(/can't tell/);

    const measured = etaText(
      {
        status: 'MEASURED',
        p50At: '2026-12-05T10:00:00Z',
        p90At: '2026-12-05T13:00:00Z',
        reason: 'slow at the weighbridge',
      },
      NOW,
    );
    expect(measured.unknown).toBe(false);
    expect(measured.main).toMatch(/Arrival about/);
    expect(measured.detail).toMatch(/slow at the weighbridge/);
  });

  it('says what the autopilot did, or why it did nothing', () => {
    expect(autopilotText({ started: true })).toMatch(/Autopilot is on it/);
    expect(autopilotText({ started: false, reason: 'No portal login yet' })).toBe(
      'No portal login yet',
    );
    expect(autopilotText({})).toMatch(/has not been asked/);
  });

  it('reads the explanation that sits under a number', () => {
    expect(whyText('because the truck is late')).toBe('because the truck is late');
    expect(whyText({ text: '18 % on 120 bills', basis: 'from the bills' })).toBe(
      '18 % on 120 bills from the bills',
    );
    expect(whyText(null)).toBe('');
  });

  it('puts the loud papers first and the quiet ones last', () => {
    const groups = groupsOf([
      { id: '1', state: 'ON_TRACK' },
      { id: '2', state: 'AT_RISK' },
      { id: '3', state: 'EXPIRED' },
      { id: '4', state: 'ACTED' },
    ]);
    expect(groups.map((group) => group.key)).toEqual([
      'needs-you',
      'expired',
      'on-track',
      'settled',
    ]);
    expect(groups[0].items.map((paper) => paper.id)).toEqual(['2']);
    expect(groups[3].items.map((paper) => paper.id)).toEqual(['4']);
  });

  it('never lets a rejection be a one-click act', () => {
    expect(isRejectAction({ code: 'REJECT_EWB' })).toBe(true);
    expect(isRejectAction({ code: 'ACCEPT_EWB' })).toBe(false);
  });

  it('uses the answer of the call, not the transport', () => {
    expect(actionResultText('REJECT_EWB', { message: 'Rejected — on record.' })).toBe(
      'Rejected — on record.',
    );
    expect(actionResultText('EXTEND_EWB', {})).toBe('Extended.');
  });
});

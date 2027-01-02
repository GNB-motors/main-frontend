import { describe, expect, it } from 'vitest';
import { translate } from '../../i18n/translate';
import PAPERS_COPY from './copy';
import {
  actionOutcome,
  actionText,
  formBody,
  formDefaults,
  formOf,
  formProblem,
  openActions,
} from './paperActions';

const t = (key, vars) => translate(PAPERS_COPY, 'en', key, vars);
const act = (code, label = '') => ({ code, label });

describe('steps of a paper', () => {
  it('asks first for what a bare click cannot say', () => {
    expect(['REJECT_EWB', 'MARK_EXTENDED', 'ASK_POD'].map((c) => formOf(act(c)))).toEqual([
      'reject',
      'extended',
      'pod',
    ]);
    expect(formOf(act('ACCEPT_EWB'))).toBeNull();
    expect(formOf(act('EXTEND_EWB'))).toBeNull();
  });

  it('calls the POD step what it does: it records a POD, it asks nobody', () => {
    expect(actionText(act('ASK_POD', 'Ask the driver for the POD'), t)).toBe('Record the POD');
    expect(actionText(act('SOMETHING_NEW', 'Do it'), t)).toBe('Do it');
  });

  it('offers no step on a paper that is closed', () => {
    const paper = { actions: [act('ACCEPT_EWB')] };
    expect(openActions(paper, 'AT_RISK')).toHaveLength(1);
    expect(openActions(paper, 'CLOSED')).toEqual([]);
    expect(openActions(paper, 'WINDOW_CLOSED')).toEqual([]);
  });
});

describe('forms', () => {
  it('a rejection needs a reason', () => {
    expect(formProblem('reject', { reason: '  ' })).toBe('errReason');
    expect(formBody('reject', { reason: ' short ' })).toEqual({ reason: 'short' });
  });

  it('a new end time is typed in IST and has to be later than the current one', () => {
    const paper = { deadlineAt: '2026-12-05T10:00:00Z' };
    expect(formDefaults('extended')).toEqual({ newEnd: '' });
    expect(formProblem('extended', { newEnd: '' }, paper)).toBe('errNewEnd');
    expect(formProblem('extended', { newEnd: '2026-12-05T15:30' }, paper)).toBe('errNewEndEarly');
    expect(formProblem('extended', { newEnd: '2026-12-05T15:31' }, paper)).toBeNull();
    expect(formBody('extended', { newEnd: '2026-12-05T18:00' })).toEqual({
      newValidUpto: '2026-12-05T12:30:00.000Z',
    });
  });

  it('a POD starts at the time now in IST, and leaves an unknown quantity out', () => {
    const values = formDefaults('pod', new Date('2026-12-05T10:00:00Z').getTime());
    expect(values.receivedAt).toBe('2026-12-05T15:30');
    expect(formBody('pod', values)).toEqual({ receivedAt: '2026-12-05T10:00:00.000Z' });
    expect(formBody('pod', { ...values, qty: '18.4' })).toMatchObject({
      deliveredQty: 18.4,
      unit: 'MT',
    });
    expect(formProblem('pod', { ...values, qty: 'some' })).toBe('errQty');
    expect(formProblem('pod', { ...values, receivedAt: '' })).toBe('errReceivedAt');
  });
});

describe('actionOutcome', () => {
  it('a refusal of the portal comes with a 200 and is not a success', () => {
    const refused = actionOutcome(
      act('EXTEND_EWB'),
      { status: 'OUTSIDE_WINDOW', message: 'The window has passed.' },
      t,
    );
    expect(refused).toEqual({ ok: false, text: 'The window has passed.' });
    expect(actionOutcome(act('REJECT_EWB'), { status: 'FAILED' }, t)).toEqual({
      ok: false,
      text: t('actionFail'),
    });
  });

  it('an accepted answer, or one with no verdict, is a success', () => {
    expect(actionOutcome(act('ACCEPT_EWB'), { status: 'ACCEPTED' }, t).ok).toBe(true);
    expect(actionOutcome(act('MARK_EXTENDED'), { pass: {} }, t)).toEqual({
      ok: true,
      text: 'New end time saved.',
    });
  });
});

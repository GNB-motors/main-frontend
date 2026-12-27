import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LanguageContext from '../../../contexts/languageContext';
import { languageOf } from '../../../i18n/languages';
import AttentionGrid from './AttentionGrid';

const show = (row, props = {}) =>
  render(
    <LanguageContext.Provider
      value={{ lang: 'en', language: languageOf('en'), setLanguage: vi.fn() }}
    >
      <MemoryRouter>
        <AttentionGrid
          day="2026-12-24"
          loading={false}
          rows={[{ period: 'day', trucks: [], ...row }]}
          {...props}
        />
      </MemoryRouter>
    </LanguageContext.Provider>,
  );

describe('AttentionGrid', () => {
  it('possible fuel loss opens the same trucks and the same day', () => {
    const row = { kind: 'moneyTheft', count: 2, state: 'ok' };
    const { unmount } = show(row);
    const link = () => screen.getByRole('link', { name: 'Open Possible fuel loss' });
    expect(link()).toHaveAttribute(
      'href',
      '/fuel-checks?result=DAY_SHORT&from=2026-12-24&to=2026-12-24',
    );
    unmount();
    // Trucks picked in the Digest stay picked on the page.
    show(row, { picked: ['WB01ZZ0001', 'WB01ZZ0002'] });
    const to = new URL(link().getAttribute('href'), 'https://fleet.invalid');
    expect(to.searchParams.get('trucks')).toBe('WB01ZZ0001,WB01ZZ0002');
  });

  it('"none" says for how many trucks fuel loss could be checked', () => {
    show({
      kind: 'moneyTheft',
      count: 0,
      state: 'empty',
      numbers: { trucks: 14, checkedTrucks: 2 },
    });
    expect(screen.getByText('None on this day.')).toBeInTheDocument();
    expect(screen.getByText('2 of 14 trucks could be checked.')).toBeInTheDocument();
  });

  it('a fleet without a fuel level is "Not measured", not a 0', () => {
    show({ kind: 'moneyTheft', count: null, state: 'unmeasured' });
    expect(screen.getByText('Not measured')).toBeInTheDocument();
    expect(screen.getByText('None of these trucks sends its fuel level.')).toBeInTheDocument();
    expect(screen.queryByText('0')).toBeNull();
  });

  it('idling nobody could measure is "Not measured", not a 0', () => {
    show({ kind: 'idling', count: null, state: 'unmeasured' });
    const tile = within(screen.getByRole('listitem'));
    expect(tile.getByText('Not measured')).toBeInTheDocument();
    expect(tile.queryByText('0')).toBeNull();
  });
});

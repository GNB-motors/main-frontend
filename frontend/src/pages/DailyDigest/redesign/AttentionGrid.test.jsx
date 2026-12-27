import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LanguageContext from '../../../contexts/languageContext';
import { languageOf } from '../../../i18n/languages';
import AttentionGrid from './AttentionGrid';

describe('AttentionGrid', () => {
  it('idling nobody could measure is "Not measured", not a 0', () => {
    render(
      <LanguageContext.Provider
        value={{ lang: 'en', language: languageOf('en'), setLanguage: vi.fn() }}
      >
        <MemoryRouter>
          <AttentionGrid
            day="2026-12-24"
            loading={false}
            rows={[{ kind: 'idling', count: null, period: 'day', state: 'unmeasured', trucks: [] }]}
          />
        </MemoryRouter>
      </LanguageContext.Provider>,
    );
    const tile = within(screen.getByRole('listitem'));
    expect(tile.getByText('Not measured')).toBeInTheDocument();
    expect(tile.queryByText('0')).toBeNull();
  });
});

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LanguageContext from '../../../contexts/languageContext';
import { languageOf } from '../../../i18n/languages';
import OdometerVarianceModal from './OdometerVarianceModal';

// Every km summed over the same windows: 1324 − 1167.6 = 156.4; 156.4 − 4.4 − 0 = 152.
const row = {
  registrationNumber: 'WB11F0362',
  windows: 7,
  unexplainedWindows: 2,
  windowsWithoutExplanation: 1,
  odometerKm: 1324,
  groundKm: 1112,
  expectedOdoKm: 1167.6,
  calibrationGapKm: 156.4,
  siteAllowanceKm: 4.4,
  gpsGapKm: 0,
  unexplainedKm: 152,
  coveredFrom: '2026-12-04T06:00:00.000Z',
  coveredTo: '2026-12-17T10:30:00.000Z',
};

function renderModal(onClose = vi.fn(), lang = 'en') {
  render(
    <LanguageContext.Provider value={{ lang, language: languageOf(lang), setLanguage: vi.fn() }}>
      <MemoryRouter>
        <button type="button">opener</button>
        <OdometerVarianceModal row={row} onClose={onClose} />
      </MemoryRouter>
    </LanguageContext.Provider>,
  );
  return onClose;
}

describe('OdometerVarianceModal', () => {
  it('shows the ladder so the figures add up top to bottom', () => {
    renderModal();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('WB 11 F 0362 · Meter shows more km than GPS')).toBeInTheDocument();
    const facts = Object.fromEntries(
      [...document.querySelectorAll('.dr-modal-facts > div')].map((d) => [
        d.querySelector('dt').textContent,
        d.querySelector('dd').textContent,
      ]),
    );
    expect(facts).toEqual({
      'Meter distance': '1,324 km',
      'Road distance (GPS)': '1,112 km',
      'Meter should show (road × this truck’s calibration)': '1,168 km',
      'Meter ran extra': '+156 km',
      'Less: moving around inside sites': '−4 km',
      'Less: stretches with no GPS': '−0 km',
      'Not explained': '+152 km',
    });
    expect(
      screen.getByText(/6 meter readings compared, 2 flagged\. 1 readings could not be checked/),
    ).toBeInTheDocument();
  });

  it('only links to tabs the vehicle page has', () => {
    renderModal();
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual([
      '/vehicles/WB11F0362?tab=fuel',
      '/vehicles/WB11F0362?tab=telemetry',
      '/vehicles/WB11F0362?tab=trips',
      '/vehicles/WB11F0362',
    ]);
  });

  it('takes focus on open and closes on the button or Escape', () => {
    const onClose = renderModal();
    const close = screen.getByRole('button', { name: 'Close' });
    expect(close).toHaveFocus();
    fireEvent.click(close);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('speaks the app language', () => {
    renderModal(vi.fn(), 'hi');
    expect(screen.getByText('मीटर की दूरी')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'बंद करें' })).toBeInTheDocument();
  });
});

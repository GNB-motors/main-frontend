import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import LanguageContext from '../../../contexts/languageContext';
import { languageOf } from '../../../i18n/languages';
import FuelWeekChart from './FuelWeekChart';

const day = (over) => ({ day: '2026-12-25', litres: 40, measuredTrucks: 1, ...over });
const show = (days) =>
  render(
    <LanguageContext.Provider
      value={{ lang: 'en', language: languageOf('en'), setLanguage: vi.fn() }}
    >
      <FuelWeekChart days={days} selectedDay="2026-12-25" />
    </LanguageContext.Provider>,
  );

describe('FuelWeekChart', () => {
  it('says how many trucks the litres come from', () => {
    show([day({ windowTrucks: 2, fleetTrucks: 14 })]);
    expect(
      screen.getByText('Diesel burned each day by the 2 of 14 trucks that send fuel readings.'),
    ).toBeInTheDocument();
  });

  it('claims no number when the server sent none', () => {
    show([day({})]);
    expect(screen.getByText('Diesel your engines burned each day, in litres.')).toBeInTheDocument();
  });
});

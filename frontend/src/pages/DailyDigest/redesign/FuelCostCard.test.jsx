import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LanguageContext from '../../../contexts/languageContext';
import { languageOf } from '../../../i18n/languages';
import { fuelCost, kpiValues } from './digestRedesignModel';
import FuelCostCard from './FuelCostCard';

const keyOnTruck = (reg, over = {}) => ({
  registrationNumber: reg,
  hours: 3,
  rupees: 240,
  longStops: 1,
  longHours: 0.5,
  shortStops: 20,
  shortHours: 2.5,
  ...over,
});
const idling = (over = {}) => ({
  key: 'excessIdling',
  status: 'empty',
  rupees: 0,
  idleThresholdMin: 20,
  measuredHours: 0,
  ignitionHours: 10.3,
  potentialRupees: 871,
  vehicles: [],
  keyOn: { trucks: [keyOnTruck('WB01ZZ0001')], truckCount: 10, hours: 10.3, rupees: 871 },
  measured: {
    trucks: 14,
    engineTrucks: 2,
    keyOnTrucks: 10,
    notMeasured: [
      { registrationNumber: 'WB01ZZ0002', reason: 'KEY_ALWAYS_ON' },
      { registrationNumber: 'WB01ZZ0003', reason: 'KEY_NEVER_ON_STANDING' },
    ],
    signalsNotWorking: [{ registrationNumber: 'WB01ZZ0004', signals: ['speed', 'odometer'] }],
  },
  ...over,
});
const diesel = (over = {}) => ({
  key: 'fuelOverModel',
  status: 'unavailable',
  rupees: null,
  compared: { trucks: 14, compared: 0, aboveRange: 0, windowDays: 7 },
  vehicles: [],
  ...over,
});

function show(brief, lang = 'en') {
  return render(
    <LanguageContext.Provider value={{ lang, language: languageOf(lang), setLanguage: vi.fn() }}>
      <MemoryRouter>
        <FuelCostCard
          cost={fuelCost(brief)}
          brief$={{ data: brief, loading: false, refetch: vi.fn() }}
          money={null}
          picked={[]}
          day="2026-12-24"
        />
      </MemoryRouter>
    </LanguageContext.Provider>,
  );
}

describe('FuelCostCard', () => {
  it('keeps measurement gaps visible and reveals excluded costs only in the details', () => {
    const { container } = show({
      totalRupees: 0,
      sections: [
        idling({ shortStops: { hours: 0.4, stops: 3, rupees: 100 }, unverifiedHours: 0.3 }),
        diesel(),
      ],
    });
    const disclosure = container.querySelector('.coverage-details');
    const summary = disclosure.querySelector('summary');
    expect(screen.getByText('Engine running is not measured for 12 of 14 trucks')).toBeVisible();
    const short = screen.getByText(
      'Short stops under 20 min: 0.4 h in 3 stops, ₹100. Not counted in the total.',
    );
    const unverified = screen.getByText(
      '0.3 h of stops could not be checked, so they have no cost.',
    );
    expect(short).not.toBeVisible();
    expect(unverified).not.toBeVisible();
    fireEvent.click(summary);
    expect(short).toBeVisible();
    expect(unverified).toBeVisible();
    fireEvent.click(summary);
    expect(short).not.toBeVisible();
    expect(screen.getByText('Engine running is not measured for 12 of 14 trucks')).toBeVisible();
  });

  it('keeps a measurement warning even when an older response has no per-truck reasons', () => {
    show({ totalRupees: 0, sections: [idling({ measured: { trucks: 3, engineTrucks: 1 } })] });
    expect(screen.getByText('Engine running is not measured for 2 of 3 trucks')).toBeVisible();
  });

  it('says "Not compared" where no truck had enough fuel data, never ₹0', () => {
    show({ totalRupees: 0, sections: [idling(), diesel()] });
    const part = screen.getByRole('heading', { name: 'Extra diesel used' }).closest('article');
    expect(within(part).getByText('Not compared')).toBeInTheDocument();
    expect(
      within(part).getByText('0 of 14 trucks had enough fuel data to compare.'),
    ).toBeInTheDocument();
    expect(within(part).queryByText('₹0')).toBeNull();
    expect(within(part).getByText(/This is not fuel theft\./)).toBeInTheDocument();
  });

  it('has no total at all when nothing could be checked', () => {
    const brief = {
      totalRupees: null,
      sections: [
        idling({
          status: 'unavailable',
          rupees: null,
          measured: { trucks: 3, engineTrucks: 0, keyOnTrucks: 3, notMeasured: [] },
        }),
        diesel(),
      ],
    };
    show(brief);
    expect(screen.getByText('No truck could be checked for this day.')).toBeInTheDocument();
    expect(screen.getAllByText('Not measured')).toHaveLength(2);
    expect(screen.queryByText('₹0')).toBeNull();
    expect(kpiValues({ byId: {}, brief }).lostUnchecked).toBe(true);
  });

  it('lists the key-on time apart from the total, truck by truck', () => {
    show({ totalRupees: 0, sections: [idling(), diesel()] });
    const line = screen.getByText('Key on while standing: 10.3 h, up to ₹871').closest('details');
    expect(within(line).getByText('WB 01 ZZ 0001')).toHaveAttribute(
      'href',
      '/idling?vehicle=WB01ZZ0001&from=2026-12-24&to=2026-12-24',
    );
    expect(
      within(line).getByText('30 min in stops of 20 min or more, 2 h 30 min in shorter stops'),
    ).toBeInTheDocument();
    expect(within(line).getByText('up to ₹240')).toBeInTheDocument();
    expect(within(line).getByText('See all 10 trucks')).toBeInTheDocument();
  });

  it('names every truck that cannot be measured, with the reason', () => {
    show({ totalRupees: 0, sections: [idling(), diesel()] });
    const block = screen
      .getByText('Engine running is not measured for 12 of 14 trucks')
      .closest('details');
    [
      /^10 trucks send only the key signal/,
      /^The key signal is always on: WB 01 ZZ 0002\./,
      /^The key signal is never on while the truck stands: WB 01 ZZ 0003\./,
      /^Speed and km signal not working: WB 01 ZZ 0004\./,
    ].forEach((text) => expect(within(block).getByText(text)).toBeInTheDocument());
  });

  it('opens the mileage of a truck above its usual range, not its parked fuel drops', () => {
    show({
      totalRupees: 1900,
      sections: [
        diesel({
          status: 'ok',
          rupees: 1900,
          compared: { trucks: 100, compared: 98, aboveRange: 1, windowDays: 7 },
          vehicles: [
            {
              registrationNumber: 'WB01ZZ0009',
              excessL: 20.4,
              normalL: 60,
              rupees: 1900,
              week: { usedL: 400, normalL: 300, excessL: 100, overPct: 33.3, usualMaxPct: 21 },
            },
          ],
        }),
      ],
    });
    expect(
      screen.getByText(
        '98 of 100 trucks had enough fuel data to compare. 1 burned more than their own usual range.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Show trucks/ }));
    expect(screen.getByText('WB 01 ZZ 0009').getAttribute('href')).toMatch(
      /^\/intelligence\?tab=mileage&vehicle=WB01ZZ0009/,
    );
    expect(
      screen.getByText(
        '20.4 L more than normal on this day. Over 7 days it burned 33.3% more, usually at most 21%.',
      ),
    ).toBeInTheDocument();
  });

  it('an older server: a null total is still "not counted yet"', () => {
    show({ totalRupees: null, sections: [{ key: 'excessIdling', rupees: null }] });
    expect(screen.getByText('Not counted yet for this day.')).toBeInTheDocument();
  });

  it.each(['hinglish', 'hi', 'bn'])('prints no English and no open placeholder in %s', (lang) => {
    const { container } = show({ totalRupees: 0, sections: [idling(), diesel()] }, lang);
    expect(container.textContent).not.toMatch(/[{}]|Not counted|Engine running|Not compared/);
  });
});

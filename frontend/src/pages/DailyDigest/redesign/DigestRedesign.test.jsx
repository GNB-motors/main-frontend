import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LanguageContext from '../../../contexts/languageContext';
import { languageOf } from '../../../i18n/languages';
import DigestRedesign from './DigestRedesign';
import OwnerValueService from '../../../services/OwnerValueService';
import FleetDataService from '../../../services/FleetDataService';

vi.mock('../../../services/FleetDataService', () => ({
  default: {
    getFleetOdometerVariance: vi.fn().mockResolvedValue({
      from: '2026-11-23T18:30:00.000Z',
      to: '2026-12-07T18:30:00.000Z',
      vehiclesInScope: 2,
      vehiclesWithWindows: 2,
      truncated: false,
      rows: [],
    }),
  },
}));

vi.mock('../../../services/OwnerValueService', () => ({
  default: {
    getRefuellingDay: vi.fn().mockResolvedValue({
      day: '2026-12-07',
      refuels: 2,
      litres: 460,
      spendInr: 45960,
      billedInr: 26260,
      estimatedInr: 19700,
      unpriced: 0,
      counts: {
        verified: 1,
        flagged: 0,
        unassessed: 0,
        unverified: 1,
        slipOnly: 0,
        sensorGlitch: 1,
      },
      truncated: false,
      rows: [
        {
          id: 'log_1',
          vehicleNumber: 'WB11F6662',
          at: '2026-12-07T08:00:00.000Z',
          status: 'VERIFIED',
          counted: true,
          litres: 263,
          billedLitres: 260,
          sensorLitres: 263,
          differenceL: 3,
          amountInr: 26260,
          amountSource: 'BILL',
          rate: 101,
          station: 'Kharagpur HP',
          confirmation: 'CONFIRMED',
        },
        {
          id: 'fill_2',
          vehicleNumber: 'WB11J7362',
          at: '2026-12-07T09:00:00.000Z',
          status: 'UNVERIFIED',
          counted: true,
          litres: 197,
          billedLitres: null,
          sensorLitres: 197,
          differenceL: null,
          amountInr: 19700,
          amountSource: 'ESTIMATE',
          rate: null,
          station: null,
          confirmation: null,
        },
        {
          id: 'fill_3',
          vehicleNumber: 'WB11F7862',
          at: '2026-12-07T10:00:00.000Z',
          status: 'SENSOR_GLITCH',
          counted: false,
          litres: 40,
          billedLitres: null,
          sensorLitres: 40,
          differenceL: null,
          amountInr: null,
          amountSource: null,
          rate: null,
          station: null,
          confirmation: null,
        },
      ],
    }),
    getDigest: vi.fn().mockResolvedValue({
      healthScore: {
        score: 83.26,
        grade: 'B',
        components: {
          theft: { weight: 30, penalty: 1.43 },
          mileage: { weight: 20, penalty: 3.93 },
        },
      },
      downtimeRisk: {
        vehicles: [
          { id: '1', registrationNumber: 'WB11R3162', daysUntilDue: 0.69, kmUntilDue: 81 },
        ],
      },
      fleetCalendar: { vehicles: [] },
      refuellingToday: {
        litresFilled: 2132.79,
        spendInr: 212631.92,
        verifiedCount: 0,
        totalCount: 16,
        lowFuelThresholdL: 75,
        lowTankBeforeTrip: [],
        fills: [{ registrationNumber: 'WB11F6662', litres: 263, amountInr: 26260 }],
      },
    }),
  },
}));

// BD Roadlines, Mon 7 Dec 2026 (stored owner report and morning brief), trimmed.
const owner = {
  report$: {
    loading: false,
    data: {
      generatedAt: '2026-12-08T02:30:09.401Z',
      sections: [
        { id: 'fleetNow', numbers: { moving: 10, dark: 40 } },
        { id: 'yesterdaysWork', numbers: { trips: 62, km: 677.1, kmPartial: true, vehicles: 48 } },
        { id: 'trend', numbers: { tripsVsPrev7Pct: 48.6, kmVsPrev7Pct: -65.1 } },
        { id: 'dataHealth', numbers: { trucks: 126, trucksNoData: 2, trucksDark: 40 }, rows: {} },
        { id: 'moneyIn', state: 'empty', numbers: {} },
        {
          id: 'exceptions',
          numbers: { attentionVersion: 2 },
          rows: [
            { kind: 'moneyTheft', count: 4, period: 'day', state: 'ok', rows: [] },
            { kind: 'broadcastNotAcknowledged', count: 346, period: 'live', state: 'ok' },
            { kind: 'sos', count: 0, period: 'day', state: 'empty' },
            { kind: 'etaSlipping', count: null, period: 'day', state: 'unmeasured' },
          ],
        },
      ],
    },
    refetch: vi.fn(),
  },
  brief$: {
    loading: false,
    refetch: vi.fn(),
    data: {
      totalRupees: 23884.05,
      partial: true,
      totalRule: 'per truck, the larger',
      sections: [
        {
          key: 'fuelOverModel',
          rupees: 21960.14,
          pricingNote:
            'Some diesel costs use the dated state price inferred from the registration number.',
          vehicles: [
            {
              registrationNumber: 'WB11K9162',
              excessL: 19.11,
              normalL: 53.1,
              rupees: 1915.01,
              fuelPricing: {
                locationSource: 'REGISTRATION_PLATE',
                regionCode: 'WB',
                priceDate: '2026-12-07',
                inrPerL: 90,
              },
            },
          ],
        },
        {
          key: 'excessIdling',
          rupees: 3337.18,
          idleThresholdMin: 20,
          measuredHours: 1.5,
          shortStops: { stops: 190, hours: 18.4, rupees: 4120, unpricedHours: 0 },
          vehicles: [{ registrationNumber: 'WB11J7362', rupees: 384.08, durationMin: 59.94 }],
        },
      ],
    },
  },
};

/** The page holds the truck pick (in its URL); here a small holder stands in for it. */
function WithPick({ lang, vehicles = [{ plate: 'WB11K9162' }, { plate: 'WB11J7362' }] }) {
  const [picked, setPicked] = useState([]);
  return (
    <LanguageContext.Provider value={{ lang, language: languageOf(lang), setLanguage: vi.fn() }}>
      <MemoryRouter>
        <DigestRedesign
          date="2026-12-07"
          onDateChange={vi.fn()}
          report={{ data: { payload: { story: [] } }, loading: false, refetch: vi.fn() }}
          owner={owner}
          fleet={{ vehicles, fleetCounts: null }}
          fuelTrend={[]}
          onRefresh={vi.fn()}
          picked={picked}
          onPick={setPicked}
        />
      </MemoryRouter>
    </LanguageContext.Provider>
  );
}

function renderPage(lang = 'en') {
  return render(<WithPick lang={lang} />);
}

describe('DigestRedesign', () => {
  it('includes a variance truck beyond the first 20 fleet entries over the full selected IST day', async () => {
    const vehicles = Array.from({ length: 21 }, (_, index) => ({ plate: `WB11A${1000 + index}` }));
    FleetDataService.getFleetOdometerVariance.mockClear();
    FleetDataService.getFleetOdometerVariance.mockResolvedValueOnce({
      vehiclesInScope: 21,
      vehiclesWithWindows: 21,
      rows: [{ registrationNumber: 'WB11A1020', odometerKm: 1324, unexplainedKm: 197 }],
    });
    render(<WithPick lang="en" vehicles={vehicles} />);
    expect(await screen.findByRole('button', { name: /WB 11 A 1020.*197 km/ })).toBeInTheDocument();
    expect(FleetDataService.getFleetOdometerVariance).toHaveBeenCalledTimes(1);
    expect(FleetDataService.getFleetOdometerVariance).toHaveBeenCalledWith(
      { from: '2026-11-23T18:30:00.000Z', to: '2026-12-07T18:30:00.000Z' },
      expect.anything(),
    );
  });

  it('draws the day with the real numbers', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Daily report' })).toBeInTheDocument();
    expect(screen.getAllByText('₹23,884').length).toBeGreaterThan(0);
    expect(screen.getByText('+49% vs last 7 days')).toBeInTheDocument();
    expect(screen.getByText('Not tracked yet: Money in.')).toBeInTheDocument();
    expect(await screen.findByText('₹45,960')).toBeInTheDocument();
    expect(screen.getByText('2 refuels, 460 L')).toBeInTheDocument();
  });

  it('shows the short stops beside the excess idling cost, not inside it', () => {
    renderPage();
    expect(
      screen.getByText(
        'Short stops under 20 min: 18.4 h in 190 stops, ₹4,120. Not counted in the total.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('The cost covers 1.5 h in stops of 20 min or more.'),
    ).toBeInTheDocument();
  });

  it('opens a truck list below both fuel summaries and keeps the summaries in place', () => {
    renderPage();
    const card = screen.getByRole('region', { name: 'Extra diesel cost' });
    const [first, second] = within(card).getAllByRole('button', { name: /^Show trucks/ });
    const summaries = first.closest('.dr-parts');
    const truckList = document.getElementById(first.getAttribute('aria-controls'));
    expect(summaries).toContainElement(second);
    expect(summaries.nextElementSibling).toBe(truckList);
    expect(within(card).queryByText('WB 11 K 9162')).toBeNull();
    fireEvent.click(first);
    expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(within(truckList).getByText('WB 11 K 9162')).toBeVisible();
    expect(within(truckList).getByText('19.1 L over its normal 53.1 L')).toBeVisible();
    expect(
      within(card).queryByText(/registration state|registration number|REGISTRATION_PLATE/i),
    ).toBeNull();
    expect(summaries).not.toHaveAttribute('data-open');
    fireEvent.click(second);
    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(within(truckList).queryByText('WB 11 K 9162')).toBeNull();
    expect(within(truckList).getByText('WB 11 J 7362')).toBeVisible();
  });

  it('shows every check with a clear action wherever there is a destination', () => {
    renderPage();
    const card = within(screen.getByRole('region', { name: 'Needs attention' }));
    expect(card.getByRole('link', { name: /Open.*Alerts to review/ })).toHaveAttribute(
      'href',
      '/alert-inbox?inboxStatus=OPEN',
    );
    expect(card.getByRole('link', { name: /Open.*Possible fuel loss/ })).toHaveAttribute(
      'href',
      expect.stringContaining('2026-12-07'),
    );
    expect(card.getByText('SOS and breakdowns')).toBeVisible();
    expect(card.getByText('None on this day.')).toBeVisible();
    expect(card.getByRole('link', { name: /Open.*SOS and breakdowns/ })).toBeVisible();
    expect(card.getByText('Not tracked yet.')).toBeVisible();
    expect(card.queryByRole('link', { name: /Late arrivals/ })).toBeNull();
    expect(card.getAllByRole('listitem')).toHaveLength(4);
  });

  it('narrows the truck lists to the picked trucks', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /All trucks/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'WB 11 J 7362' }));
    expect(screen.getByText('Showing 1 of 2 trucks:')).toBeInTheDocument();
    const card = screen.getByRole('region', { name: 'Extra diesel cost' });
    within(card)
      .getAllByRole('button', { name: /^Show trucks/ })
      .forEach((b) => fireEvent.click(b));
    expect(within(card).queryByText('WB 11 K 9162')).toBeNull();
    expect(within(card).getByText('WB 11 J 7362')).toBeInTheDocument();
    // The pick is asked of the server, not only filtered on the page.
    await waitFor(() =>
      expect(OwnerValueService.getRefuellingDay).toHaveBeenLastCalledWith(
        { day: '2026-12-07', trucks: ['WB11J7362'] },
        expect.anything(),
      ),
    );
  });

  it('speaks the language picked in Settings', () => {
    renderPage('hi');
    expect(screen.getByRole('heading', { level: 1, name: 'रोज़ की रिपोर्ट' })).toBeInTheDocument();
    expect(screen.getByText('अतिरिक्त डीज़ल ख़र्च')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /गाड़ियाँ दिखाएँ/ })).toHaveLength(2);
  });

  it('lists the day’s counted refills, and every refill with its class behind Show all', async () => {
    renderPage();
    await screen.findByText('₹45,960');
    expect(
      screen.queryByText('Gauge glitch, not counted', { selector: '.dr-rf-class' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Show all refills \(3\)/ }));
    expect(
      screen.getByText('Gauge glitch, not counted', { selector: '.dr-rf-class' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/≈ ₹19,700/)).toBeInTheDocument();
  });

  it('shows What to do next with clear task rows, and empty/skeleton fillers when empty or loading', async () => {
    const { rerender } = render(
      <LanguageContext.Provider
        value={{ lang: 'en', language: languageOf('en'), setLanguage: vi.fn() }}
      >
        <MemoryRouter>
          <DigestRedesign
            date="2026-12-07"
            onDateChange={vi.fn()}
            report={{
              data: {
                payload: {
                  story: [
                    {
                      key: 'issues',
                      status: 'ok',
                      items: [
                        { label: 'Critical', value: 4 },
                        { label: 'Caution', value: 12 },
                        {
                          label: 'Subscription expiring or expired',
                          value: 'critical',
                          link: '/alert-inbox',
                        },
                      ],
                    },
                    { key: 'fuel', status: 'ok', text: 'No bills are recorded yet.', items: [] },
                  ],
                },
              },
              loading: false,
              refetch: vi.fn(),
            }}
            owner={owner}
            fleet={{
              vehicles: [
                { plate: 'WB11K9162', status: 'moving' },
                { plate: 'WB11J7362', status: 'idling' },
                { plate: 'WB11F6662', status: 'stopped' },
                { plate: 'WB11F7862', status: 'offline' },
              ],
              fleetCounts: null,
            }}
            fuelTrend={[]}
            onRefresh={vi.fn()}
          />
        </MemoryRouter>
      </LanguageContext.Provider>,
    );

    const waitCard = within(screen.getByRole('region', { name: 'What to do next' }));
    expect(waitCard.getByText('Urgent truck problems')).toBeInTheDocument();
    expect(waitCard.getByText('Start with: Subscription expiring or expired')).toBeInTheDocument();
    expect(waitCard.getByText('12 warnings to check too')).toBeInTheDocument();
    expect(waitCard.getByText('Check possible fuel loss')).toBeInTheDocument();
    expect(waitCard.getByText('No bills yet')).toBeInTheDocument();
    expect(
      waitCard.getByText('Start from the top — urgent tasks need your check first.'),
    ).toBeInTheDocument();
    expect(waitCard.getByRole('link', { name: /Open alerts/ })).toHaveAttribute(
      'href',
      '/alert-inbox',
    );

    const truckCard = within(screen.getByRole('region', { name: 'Truck status now' }));
    const movingTile = truckCard.getByText('Moving').closest('li');
    const idlingTile = truckCard.getByText('Engine on, stopped').closest('li');
    const stoppedTile = truckCard.getByText('Stopped').closest('li');
    const offlineTile = truckCard.getByText('No GPS signal').closest('li');
    expect(movingTile).toHaveStyle({ '--truck-status': '#0C9F41' });
    expect(idlingTile).toHaveStyle({ '--truck-status': '#F97316' });
    expect(stoppedTile).toHaveStyle({ '--truck-status': '#9333EA' });
    expect(offlineTile).toHaveStyle({ '--truck-status': '#9CA3AF' });
    expect(truckCard.getByText('All GPS trackers and accounts look fine.')).toBeInTheDocument();

    fireEvent.click(truckCard.getByRole('button', { name: /Show trucks · Moving/ }));
    expect(truckCard.getByText('WB 11 K 9162')).toBeVisible();

    const detailsBtn = screen.getByRole('button', { name: /Show all details/ });
    expect(detailsBtn).toHaveClass('dr-btn--primary');
    expect(detailsBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(detailsBtn);
    expect(detailsBtn).toHaveAttribute('aria-expanded', 'true');

    const runSection = within(screen.getByRole('region', { name: 'Running, fuel and drivers' }));
    expect(
      runSection.queryByText(
        'Drivers who saved diesel and drove steadily on this day will appear here once trips are checked.',
      ),
    ).not.toBeInTheDocument();
    expect(
      runSection.queryByText(
        'Drivers or trucks flagged for extra diesel, long idling, or driving alerts on this day will appear here.',
      ),
    ).not.toBeInTheDocument();

    expect(await screen.findByText('Fleet health')).toBeInTheDocument();
    expect(screen.getByText('Marks lost')).toBeInTheDocument();
    expect(screen.getByText('−1.4 of 30')).toBeInTheDocument();
    expect(screen.getByText('−3.9 of 20')).toBeInTheDocument();

    rerender(
      <LanguageContext.Provider
        value={{ lang: 'en', language: languageOf('en'), setLanguage: vi.fn() }}
      >
        <MemoryRouter>
          <DigestRedesign
            date="2026-12-07"
            onDateChange={vi.fn()}
            report={{ data: null, loading: true, refetch: vi.fn() }}
            owner={{
              report$: { loading: true, data: null, refetch: vi.fn() },
              brief$: { loading: true, data: null, refetch: vi.fn() },
            }}
            live={{ isLoading: true }}
            fleet={{ vehicles: [], fleetCounts: null }}
            fuel={{ loading: true }}
            fuelTrend={[]}
            onRefresh={vi.fn()}
          />
        </MemoryRouter>
      </LanguageContext.Provider>,
    );

    expect(screen.getByLabelText('Loading tasks…')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByLabelText('Loading truck status…')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('heading', { name: 'Who drove well' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Who needs a word' })).not.toBeInTheDocument();
  });

  it('shows Not counted instead of full marks when no vehicle documents are uploaded', async () => {
    OwnerValueService.getDigest.mockResolvedValueOnce({
      healthScore: {
        score: 90,
        grade: 'A',
        components: {
          compliance: {
            weight: 25,
            penalty: 0,
            unmeasured: true,
            detail: '0 of 126 vehicle(s) have documents uploaded — component skipped',
          },
          mileage: {
            weight: 20,
            penalty: 0,
            detail: 'fleet 4.2 km/L vs target 4 km/L',
          },
        },
      },
      downtimeRisk: { vehicles: [] },
      fleetCalendar: { vehicles: [] },
      refuellingToday: null,
    });
    renderPage();
    expect(await screen.findByText('Not measured yet')).toBeInTheDocument();
    expect(screen.getByText('Not counted')).toBeInTheDocument();
    expect(screen.queryByText('0 of 25')).toBeNull();
  });
});

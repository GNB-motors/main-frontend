import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LanguageContext from '../../../contexts/languageContext';
import { languageOf } from '../../../i18n/languages';
import DigestRedesign from './DigestRedesign';
import OwnerValueService from '../../../services/OwnerValueService';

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
          rows: [{ kind: 'moneyTheft', count: 4, period: 'day', state: 'ok', rows: [] }],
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
          vehicles: [
            { registrationNumber: 'WB11K9162', excessL: 19.11, normalL: 53.1, rupees: 1915.01 },
          ],
        },
        {
          key: 'excessIdling',
          rupees: 3337.18,
          vehicles: [{ registrationNumber: 'WB11J7362', rupees: 384.08, durationMin: 59.94 }],
        },
      ],
    },
  },
};

/** The page holds the truck pick (in its URL); here a small holder stands in for it. */
function WithPick({ lang }) {
  const [picked, setPicked] = useState([]);
  return (
    <LanguageContext.Provider value={{ lang, language: languageOf(lang), setLanguage: vi.fn() }}>
      <MemoryRouter>
        <DigestRedesign
          date="2026-12-07"
          onDateChange={vi.fn()}
          report={{ data: { payload: { story: [] } }, loading: false, refetch: vi.fn() }}
          owner={owner}
          fleet={{ vehicles: [{ plate: 'WB11K9162' }, { plate: 'WB11J7362' }], fleetCounts: null }}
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
  it('draws the day with the real numbers', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Daily report' })).toBeInTheDocument();
    expect(screen.getAllByText('₹23,884').length).toBeGreaterThan(0);
    expect(screen.getByText('+49% vs last 7 days')).toBeInTheDocument();
    expect(screen.getByText('Not tracked yet: Money in.')).toBeInTheDocument();
    expect(await screen.findByText('₹45,960')).toBeInTheDocument();
    expect(screen.getByText('2 refuels · 460 L')).toBeInTheDocument();
  });

  it('hides each part’s trucks until Show trucks', () => {
    renderPage();
    const card = screen.getByRole('region', { name: 'Extra fuel costs to review' });
    expect(within(card).queryByText('WB 11 K 9162')).toBeNull();
    fireEvent.click(within(card).getAllByRole('button', { name: /^Show trucks/ })[0]);
    expect(within(card).getByText('WB 11 K 9162')).toBeInTheDocument();
    expect(within(card).getByText('19.1 L over its normal 53.1 L')).toBeInTheDocument();
  });

  it('narrows the truck lists to the picked trucks', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /All trucks/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'WB 11 J 7362' }));
    expect(screen.getByText('Showing 1 of 2 trucks:')).toBeInTheDocument();
    const card = screen.getByRole('region', { name: 'Extra fuel costs to review' });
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
    expect(screen.getByText('ज़्यादा डीज़ल ख़र्च, जाँचें')).toBeInTheDocument();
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
});

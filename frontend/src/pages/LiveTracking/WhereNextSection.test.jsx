import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const { getWhereNext } = vi.hoisted(() => ({ getWhereNext: vi.fn() }));

vi.mock('../../services/fleetViewService', () => ({
  fleetViewService: { getWhereNext },
}));

import WhereNextSection from './WhereNextSection';

const destination = {
  place: {
    id: 'site-dankuni',
    kind: 'SITE',
    name: 'DANKUNI SIDING',
    category: 'PLANT',
    lat: 22.6,
    lng: 88.3,
    radiusM: 500,
  },
  probability: 0.75,
  reason: 'Usually goes here after JK BUXAR (18 of 24 times)',
  eta: {
    at: '2026-11-02T19:10:00Z',
    earliestAt: '2026-11-02T18:40:00Z',
    latestAt: '2026-11-02T20:00:00Z',
    driveMin: 200,
    breakMin: 40,
    congestion: 'HEAVY',
    congestionWhy: 'Usual for Monday 18:00 on this road',
  },
  route: { polyline: [], km: 412, viaNames: ['NH19', 'Mohania'], usedTimes: 18 },
  breakHabit: {
    probability: 0.62,
    usualPlace: null,
    usualMin: 40,
    text: 'Usually stops 40 min at Mohania dhaba',
  },
  overspeedRisk: {
    probability: 0.4,
    place: null,
    text: 'Has gone over 60 km/h near Sasaram 3 times this month',
  },
};

describe('WhereNextSection', () => {
  beforeEach(() => {
    getWhereNext.mockReset();
  });

  it('asks for the prediction once, for the truck on screen', async () => {
    getWhereNext.mockResolvedValue({ destinations: [destination], basis: null, computedAt: null });
    render(<WhereNextSection registrationNumber="WB11L8862" />);
    await waitFor(() => expect(getWhereNext).toHaveBeenCalledTimes(1));
    expect(getWhereNext.mock.calls[0][0]).toBe('WB11L8862');
  });

  it('shows the top guess as one plain line', async () => {
    getWhereNext.mockResolvedValue({ destinations: [destination], basis: null, computedAt: null });
    render(<WhereNextSection registrationNumber="WB11L8862" />);
    await waitFor(() => expect(screen.getByText('DANKUNI SIDING')).toBeInTheDocument());
    expect(screen.getByText('Likely next stop')).toBeInTheDocument();
    expect(screen.getByText(/412 km/)).toBeInTheDocument();
  });

  it.each([
    null,
    {},
    { name: '' },
    { name: '   ' },
    { name: 'Unnamed stop' },
    { name: ' unnamed PLACE ' },
    { name: 'Unnamed place', locality: 'Panagarh' },
  ])(
    'hides an unnamed top stop instead of showing an empty prediction card (%j)',
    async (place) => {
      const response = { destinations: [{ ...destination, place }] };
      const onPrediction = vi.fn();
      getWhereNext.mockResolvedValue(response);
      const { container } = render(
        <WhereNextSection registrationNumber="WB11L8862" onPrediction={onPrediction} />,
      );
      await waitFor(() =>
        expect(onPrediction).toHaveBeenLastCalledWith(expect.objectContaining({ data: response })),
      );
      expect(container).toBeEmptyDOMElement();
    },
  );

  // The model internals an owner never needs: the sample paragraph, the raw
  // reason with its run counts, the learned traffic band, and the raw
  // probability are all gone from the owner-facing line.
  it('never leaks model internals', async () => {
    getWhereNext.mockResolvedValue({
      destinations: [destination],
      basis: { text: "From 156 of this truck's visits and 20000 fleet visits since 15 Sept" },
      computedAt: null,
    });
    render(<WhereNextSection registrationNumber="WB11L8862" />);
    await waitFor(() => expect(screen.getByText('DANKUNI SIDING')).toBeInTheDocument());
    expect(screen.queryByText(/18 of 24 times/)).not.toBeInTheDocument();
    expect(screen.queryByText(/fleet visits/)).not.toBeInTheDocument();
    expect(screen.queryByText(/learned band/)).not.toBeInTheDocument();
    expect(screen.queryByText(/0\.75/)).not.toBeInTheDocument();
    expect(screen.queryByText('75%')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Open|Close/ })).not.toBeInTheDocument();
  });

  it('never shows a held guess, and says why it is held', async () => {
    getWhereNext.mockResolvedValue({
      held: true,
      destinations: [destination],
      basis: { text: "Last fix is not near any of this org's places." },
    });
    render(<WhereNextSection registrationNumber="WB11J8562" />);
    expect(await screen.findByText('Where next · not sure yet')).toBeInTheDocument();
    expect(screen.queryByText(/DANKUNI SIDING/)).toBeNull();
    expect(await screen.findByText(/On the road between places/)).toBeInTheDocument();
  });

  // An ETA that has already passed says nothing about when the truck will
  // arrive, so the time is never printed.
  it('never prints an ETA that has already passed', async () => {
    getWhereNext.mockResolvedValue({
      destinations: [{ ...destination, eta: { ...destination.eta, at: '2020-01-01T10:00:00Z' } }],
      basis: null,
      computedAt: null,
    });
    render(<WhereNextSection registrationNumber="WB11L8862" />);
    await waitFor(() => expect(screen.getByText('DANKUNI SIDING')).toBeInTheDocument());
    expect(screen.queryByText(/ETA \d/)).not.toBeInTheDocument();
    expect(screen.getByText(/ETA passed/)).toBeInTheDocument();
  });

  it('prints an ETA that is still ahead of the owner', async () => {
    getWhereNext.mockResolvedValue({
      destinations: [{ ...destination, eta: { ...destination.eta, at: '2099-01-01T10:00:00Z' } }],
      basis: null,
      computedAt: null,
    });
    render(<WhereNextSection registrationNumber="WB11L8862" />);
    await waitFor(() => expect(screen.getByText('DANKUNI SIDING')).toBeInTheDocument());
    expect(screen.getByText(/ETA \d/)).toBeInTheDocument();
    expect(screen.queryByText(/ETA passed/)).not.toBeInTheDocument();
  });

  it('says the answer is not ready when the backend holds it', async () => {
    getWhereNext.mockResolvedValue({
      held: true,
      why: { text: 'Still being checked.', basis: '122 of 196 rows' },
    });
    render(<WhereNextSection registrationNumber="WB11L8862" />);
    await waitFor(() => expect(screen.getByText('Still being checked.')).toBeInTheDocument());
  });

  // The endpoint is not on prod yet: a failed request, or no guess, is
  // nothing real to say — the section is not drawn at all.
  it('draws nothing when the request fails', async () => {
    getWhereNext.mockRejectedValue(Object.assign(new Error('Not found'), { status: 404 }));
    const { container } = render(<WhereNextSection registrationNumber="WB11L8862" />);
    await waitFor(() => expect(getWhereNext).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('says why when there is no guess', async () => {
    getWhereNext.mockResolvedValue({
      destinations: [],
      basis: null,
      computedAt: null,
      noPredictionWhy: { text: 'We do not have enough of this truck’s history to guess.' },
    });
    render(<WhereNextSection registrationNumber="WB11L8862" />);
    expect(await screen.findByText(/do not have enough of this truck/)).toBeInTheDocument();
    expect(screen.getByText('Where next · no guess')).toBeInTheDocument();
  });

  it('draws nothing when there is no guess and no reason', async () => {
    getWhereNext.mockResolvedValue({ destinations: [], basis: null, computedAt: null });
    const { container } = render(<WhereNextSection registrationNumber="WB11L8862" />);
    await waitFor(() => expect(getWhereNext).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});

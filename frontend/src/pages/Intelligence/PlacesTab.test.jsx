import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('./IntelligenceService', () => ({
  default: { getPlaceQuestions: vi.fn(), getTripsHistory: vi.fn(), answerPlaceQuestion: vi.fn() },
}));

import IntelligenceService from './IntelligenceService';
import PlacesTab from './PlacesTab';

const questions = {
  items: [
    {
      id: 'q-501',
      tripsAffected: 124,
      trucks: 18,
      suggestion: {
        name: 'JK BUXAR PLANT GATE',
        category: 'PLANT',
        source: 'OSM',
        confidence: 0.82,
      },
      alternatives: [{ name: 'JK BUXAR SIDING', source: 'OSM' }],
      sampleTrips: [{ label: 'Trip on 1 Nov', to: '/auto-trips/trip-88213' }],
      why: {
        text: 'Trucks stop here 1.5 h on average after loading.',
        basis: '124 trips from 18 trucks since 15 Sep',
      },
    },
  ],
  total: 1,
};

const history = {
  items: [
    {
      kind: 'VISIT',
      registrationNumber: 'WB11L8862',
      place: { id: 'poi-1', name: 'OCL Buxar', category: 'PLANT' },
      arrivedAt: '2026-11-01T10:00:00Z',
      departedAt: '2026-11-01T11:00:00Z',
      dwellMin: 60,
      purpose: 'LOADING',
    },
  ],
  total: 1,
  countsByPlace: [{ place: { id: 'poi-1', name: 'OCL Buxar', category: 'PLANT' }, visits: 14 }],
};

describe('PlacesTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    IntelligenceService.getPlaceQuestions.mockResolvedValue(questions);
    IntelligenceService.getTripsHistory.mockResolvedValue(history);
  });

  it('shows the places waiting for an answer', async () => {
    render(
      <MemoryRouter>
        <PlacesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: /Places waiting for your answer/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/JK BUXAR PLANT GATE/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeInTheDocument();
    expect(screen.getByText('124 trips from 18 trucks since 15 Sep')).toBeInTheDocument();
    expect(
      screen.getByText('Trucks stop here 1.5 h on average after loading.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /JK BUXAR PLANT GATE: Trip on 1 Nov/ }),
    ).toHaveAttribute('href', '/auto-trips/trip-88213');
    expect(screen.getByRole('link', { name: /See all/ })).toHaveAttribute(
      'href',
      '/auto-trips?tab=questions',
    );
    expect(screen.getByRole('heading', { name: /all dates/ })).toBeInTheDocument();
  });

  it('reports no unanswered questions without claiming complete place coverage', async () => {
    IntelligenceService.getPlaceQuestions.mockResolvedValue({ items: [], total: 0 });

    render(
      <MemoryRouter>
        <PlacesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(await screen.findByText('No unanswered place questions returned.')).toBeInTheDocument();
  });

  it('shows the busiest places of the period', async () => {
    render(
      <MemoryRouter>
        <PlacesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Busiest places')).toBeInTheDocument();
    // The heading shows before the history request resolves; wait for the row itself.
    expect(await screen.findByText('OCL Buxar')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('1 h')).toBeInTheDocument();
  });

  it('does not leave place counts from the previous date range on screen while loading', async () => {
    IntelligenceService.getTripsHistory
      .mockResolvedValueOnce(history)
      .mockImplementationOnce(() => new Promise(() => {}));
    const view = render(
      <MemoryRouter>
        <PlacesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );
    expect(await screen.findByText('OCL Buxar')).toBeInTheDocument();

    view.rerender(
      <MemoryRouter>
        <PlacesTab from="2026-11-03" to="2026-11-09" />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Loading selected period…')).toBeInTheDocument();
    expect(screen.queryByText('OCL Buxar')).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Filter place type' })).not.toBeInTheDocument();
    expect(IntelligenceService.getPlaceQuestions).toHaveBeenCalledTimes(1);
  });

  it('says the endpoint is still being built on a 404', async () => {
    IntelligenceService.getPlaceQuestions.mockRejectedValue({ status: 404 });
    IntelligenceService.getTripsHistory.mockRejectedValue({ status: 404 });

    render(
      <MemoryRouter>
        <PlacesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getAllByText(/is being built/).length).toBeGreaterThan(0));
  });
  it('persists confirmation through the API before showing saved', async () => {
    IntelligenceService.answerPlaceQuestion.mockResolvedValue({
      placeId: 'site-1',
      tripsUpdated: 2,
    });
    render(
      <MemoryRouter>
        <PlacesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Saved as JK BUXAR PLANT GATE');
    expect(IntelligenceService.answerPlaceQuestion).toHaveBeenCalledWith('q-501', {
      answer: 'CONFIRM',
      name: 'JK BUXAR PLANT GATE',
      category: 'PLANT',
    });
  });
  it('does not claim a save when the API lacks the place-radius evidence to persist it', async () => {
    IntelligenceService.answerPlaceQuestion.mockResolvedValue({ placeId: null, tripsUpdated: 0 });
    render(
      <MemoryRouter>
        <PlacesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The place was not saved');
    expect(screen.queryByText(/Saved as/)).not.toBeInTheDocument();
  });

  it('says the trips stay open when the answer named the place but closed no trip', async () => {
    // The new backend labels a dhaba or a yard and leaves its trips open, so
    // `tripsUpdated: 0` is a normal result and must not read as a failure.
    IntelligenceService.answerPlaceQuestion.mockResolvedValue({
      placeId: 'site-1',
      tripsUpdated: 0,
    });
    render(
      <MemoryRouter>
        <PlacesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'These trips stay open until their drop is found',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the kilometres at stake and the kind of question when the server sends them', async () => {
    IntelligenceService.getPlaceQuestions.mockResolvedValue({
      items: [
        {
          ...questions.items[0],
          kind: 'LONG_STOP',
          kmAtStake: 1240,
          suspicious: 3,
        },
      ],
      total: 1,
    });
    render(
      <MemoryRouter>
        <PlacesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );
    expect(await screen.findByText('1,240 km depend on this answer')).toBeInTheDocument();
    expect(
      screen.getByText('Trucks stop here for a long time. Is this a delivery point?'),
    ).toBeInTheDocument();
    expect(screen.getByText(/3 trips here look unusual/)).toBeInTheDocument();
  });

  it('says nothing about kilometres on the old backend, and never prints undefined', async () => {
    render(
      <MemoryRouter>
        <PlacesTab from="2026-10-27" to="2026-11-02" />
      </MemoryRouter>,
    );
    await screen.findByText('JK BUXAR PLANT GATE');
    expect(screen.queryByText(/depend on this answer/)).not.toBeInTheDocument();
    expect(screen.queryByText(/look unusual/)).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain('undefined');
  });
});

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import TripFuelCard from './TripFuelCard';

const incident = {
  key: 'drop:loc1:v1:2026-11-20T08:00:00.000Z',
  kind: 'PARKED_DROP',
  sources: ['PARKED_DROP'],
  startAt: '2026-11-20T08:00:00.000Z',
  endAt: '2026-11-20T08:40:00.000Z',
  litres: 22,
  before: null,
  after: null,
  lat: 22.3,
  lng: 87.3,
  place: 'Kolaghat dhaba',
  leg: 'RETURN',
};

const renderCard = (summary, props = {}) =>
  render(
    <MemoryRouter>
      <TripFuelCard summary={summary} registrationNumber="WB11S6162" {...props} />
    </MemoryRouter>,
  );

describe('Fuel checks drops on the trip fuel card', () => {
  it('lists each drop with its change, place, leg and source, and links to Fuel checks', () => {
    const onPlay = vi.fn();
    renderCard({ burntL: 50, fuelIncidents: [incident] }, { playable: () => true, onPlay });
    expect(screen.getByText('1 drop to check')).toBeInTheDocument();
    expect(screen.getByText('Fuel drop while parked')).toBeInTheDocument();
    expect(screen.getByText('−22 L')).toBeInTheDocument();
    expect(
      screen.getByText('Kolaghat dhaba · Empty return · Seen by tank sensor while parked'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See in Fuel checks →' })).toHaveAttribute(
      'href',
      '/fuel-checks?vehicle=WB11S6162&from=2026-11-20&to=2026-11-20',
    );
    fireEvent.click(screen.getByRole('button', { name: /Play the replay from the fuel drop/ }));
    expect(onPlay).toHaveBeenCalledWith('2026-11-20T08:00:00.000Z');
    expect(document.body.textContent).not.toMatch(/theft/i);
  });

  it('hides Play when the replay cannot reach the drop', () => {
    renderCard({ fuelIncidents: [incident] }, { playable: () => false, onPlay: vi.fn() });
    expect(screen.queryByRole('button', { name: /Play/ })).not.toBeInTheDocument();
  });

  it('says there was none when the server sent an empty list', () => {
    renderCard({ fuelIncidents: [] });
    expect(screen.getByText('No fuel drop on this trip')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('renders nothing new for a server that does not send drops yet', () => {
    renderCard({ burntL: 50 });
    expect(screen.queryByText(/Fuel drops \(from Fuel checks\)/)).not.toBeInTheDocument();
  });

  it('hides the answer buttons from anyone who may not answer', () => {
    renderCard({ fuelIncidents: [incident] }, { onReview: vi.fn() });
    expect(screen.queryByRole('button', { name: /false alarm/i })).not.toBeInTheDocument();
  });

  it('saves a false alarm, strikes the drop through and offers Undo', async () => {
    const onReview = vi.fn().mockResolvedValue({
      incident: { ...incident, review: 'FALSE', evidenceChanged: false },
    });
    renderCard({ fuelIncidents: [incident] }, { canReview: true, onReview });
    fireEvent.click(screen.getByRole('button', { name: /as a false alarm/ }));
    expect(onReview).toHaveBeenCalledWith(incident.key, 'FALSE');
    expect(await screen.findByText('False alarm · not counted')).toBeInTheDocument();
    expect(screen.getByText('1 false alarm')).toBeInTheDocument();
    expect(screen.getByText('−22 L').tagName).toBe('S');
    expect(screen.getByRole('button', { name: /Undo the answer/ })).toBeInTheDocument();
  });

  it('Undo takes the answer back and the drop is open again', async () => {
    const answered = { ...incident, review: 'FALSE', evidenceChanged: false };
    const onReview = vi.fn().mockResolvedValue({ incident });
    renderCard({ fuelIncidents: [answered] }, { canReview: true, onReview });
    fireEvent.click(screen.getByRole('button', { name: /Undo the answer/ }));
    expect(onReview).toHaveBeenCalledWith(incident.key, 'WITHDRAWN');
    expect(await screen.findByText('1 drop to check')).toBeInTheDocument();
    expect(screen.queryByText('False alarm · not counted')).not.toBeInTheDocument();
  });

  it('a failed save keeps the drop as it was and frees the buttons', async () => {
    const onReview = vi.fn().mockRejectedValue(new Error('nope'));
    renderCard({ fuelIncidents: [incident] }, { canReview: true, onReview });
    fireEvent.click(screen.getByRole('button', { name: /as a real drop/ }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /as a real drop/ })).not.toBeDisabled(),
    );
    expect(screen.getByText('1 drop to check')).toBeInTheDocument();
  });

  it('badges a drop whose evidence changed after the answer', () => {
    renderCard({
      fuelIncidents: [{ ...incident, review: 'CONFIRMED', evidenceChanged: true }],
    });
    expect(screen.getByText('Checked · real drop')).toBeInTheDocument();
    expect(screen.getByText('New evidence since the answer')).toBeInTheDocument();
  });

  it('marks and scrolls to the drop the report linked to', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const other = { ...incident, key: 'theft:other', startAt: '2026-11-20T10:00:00.000Z' };
    renderCard({ fuelIncidents: [incident, other] }, { focusKey: 'theft:other' });
    const marked = document.querySelector('.atx-fuel-drop.is-focus');
    expect(marked).not.toBeNull();
    expect(marked).toHaveAttribute('aria-current', 'true');
    expect(document.querySelectorAll('.atx-fuel-drop.is-focus')).toHaveLength(1);
    expect(scroll).toHaveBeenCalledTimes(1);
    delete Element.prototype.scrollIntoView;
  });

  it('says so when the linked drop is no longer on the trip', () => {
    renderCard({ fuelIncidents: [incident] }, { focusKey: 'theft:gone' });
    expect(screen.getByText(/no longer on this trip/)).toBeInTheDocument();
  });
});

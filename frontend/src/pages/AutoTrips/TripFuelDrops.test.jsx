import { fireEvent, render, screen } from '@testing-library/react';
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
});

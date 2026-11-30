import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import TripsRedirect from './TripsRedirect';

function Destination() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="destination">{pathname + search + hash}</output>;
}

it('redirects an old trip URL while retaining query, hash and encoded trip id', async () => {
  render(
    <MemoryRouter
      initialEntries={['/trips/trip%2F12?returnTo=%2Fauto-trips%3Fstatus%3DOPEN#timeline']}
    >
      <Routes>
        <Route path="/trips/:id" element={<TripsRedirect />} />
        <Route path="/auto-trips/:id" element={<Destination />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByLabelText('destination')).toHaveTextContent(
    '/auto-trips/trip%2F12?returnTo=%2Fauto-trips%3Fstatus%3DOPEN#timeline',
  );
});

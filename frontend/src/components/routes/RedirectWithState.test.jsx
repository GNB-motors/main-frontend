import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import RedirectWithState from './RedirectWithState';

function Destination() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="destination">{pathname + search + hash}</output>;
}

it('keeps incoming filters and hash while an explicit redirect tab wins', async () => {
  render(
    <MemoryRouter initialEntries={['/old?vehicle=WB11A1234&tab=old#row-2']}>
      <Routes>
        <Route path="/old" element={<RedirectWithState to="/auto-trips?tab=trips" />} />
        <Route path="/auto-trips" element={<Destination />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByLabelText('destination')).toHaveTextContent(
    '/auto-trips?vehicle=WB11A1234&tab=trips#row-2',
  );
});

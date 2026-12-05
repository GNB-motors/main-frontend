import { expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import RedirectWithState from './RedirectWithState';

function Destination() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="destination">{pathname + search + hash}</output>;
}

function BackButton() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      Back
    </button>
  );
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

it('replaces a legacy URL so Back returns to the page before it', async () => {
  render(
    <MemoryRouter initialEntries={['/before', '/old?from=2026-11-01#summary']} initialIndex={1}>
      <BackButton />
      <Routes>
        <Route path="/old" element={<RedirectWithState to="/auto-trips?tab=trips" />} />
        <Route path="/auto-trips" element={<Destination />} />
        <Route path="/before" element={<output aria-label="destination">/before</output>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(await screen.findByLabelText('destination')).toHaveTextContent(
    '/auto-trips?from=2026-11-01&tab=trips#summary',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(await screen.findByLabelText('destination')).toHaveTextContent('/before');
});

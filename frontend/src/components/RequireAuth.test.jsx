import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import RequireAuth from './RequireAuth';
import { setSession, clearSession } from '../utils/session';

const jwtExpiringAt = (exp) => `header.${btoa(JSON.stringify({ exp }))}.signature`;
const nowSeconds = () => Math.floor(Date.now() / 1000);

function LoginDestination() {
  const location = useLocation();
  return (
    <>
      <p>login page</p>
      <output aria-label="login return">{location.state?.returnTo || ''}</output>
    </>
  );
}

function renderProtected(initialEntry = '/profile') {
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login" element={<LoginDestination />} />
        <Route
          path="/trip-ops/*"
          element={
            <RequireAuth>
              <p>dashboard shell</p>
            </RequireAuth>
          }
        />
        <Route
          path="*"
          element={
            <RequireAuth>
              <p>dashboard shell</p>
            </RequireAuth>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('RequireAuth', () => {
  beforeEach(() => {
    clearSession();
  });

  it('sends an anonymous visitor to /login without rendering the shell', () => {
    renderProtected();
    expect(screen.getByText('login page')).toBeInTheDocument();
    expect(screen.queryByText('dashboard shell')).not.toBeInTheDocument();
  });

  it('keeps the intended path, query and hash for the login redirect', () => {
    renderProtected('/trip-ops/eway-bills?branch=west#pending');
    expect(screen.getByText('login page')).toBeInTheDocument();
    expect(screen.getByLabelText('login return')).toHaveTextContent(
      '/trip-ops/eway-bills?branch=west#pending',
    );
  });

  it('treats an expired token as signed out', () => {
    setSession({ token: jwtExpiringAt(nowSeconds() - 60) });
    renderProtected();
    expect(screen.getByText('login page')).toBeInTheDocument();
    expect(screen.queryByText('dashboard shell')).not.toBeInTheDocument();
  });

  it('renders the shell for a valid token', () => {
    setSession({ token: jwtExpiringAt(nowSeconds() + 3600) });
    renderProtected();
    expect(screen.getByText('dashboard shell')).toBeInTheDocument();
    expect(screen.queryByText('login page')).not.toBeInTheDocument();
  });
});

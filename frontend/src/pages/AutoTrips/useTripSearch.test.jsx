import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import useTripSearch from './useTripSearch';

function Search() {
  const [params, setParams] = useSearchParams();
  const { input, setInput } = useTripSearch(params, setParams);
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <>
      <input aria-label="Trip search" value={input} onChange={(e) => setInput(e.target.value)} />
      <button onClick={() => navigate(-1)}>Back</button>
      <button onClick={() => navigate(1)}>Forward</button>
      <button onClick={() => setParams({ search: params.get('search'), status: 'OPEN' })}>
        On the road
      </button>
      <output data-testid="address">{location.search}</output>
    </>
  );
}

function mount(entries = ['/auto-trips?search=WB01', '/auto-trips?search=WB02']) {
  render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Search />
    </MemoryRouter>,
  );
}

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 400)));
const input = () => screen.getByRole('textbox', { name: 'Trip search' });
const address = () => screen.getByTestId('address');

it('restores both the input and URL on Back and Forward without overwriting history', async () => {
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  await settle();
  expect(input()).toHaveValue('WB01');
  expect(address()).toHaveTextContent('?search=WB01');
  fireEvent.click(screen.getByRole('button', { name: 'Forward' }));
  await settle();
  expect(input()).toHaveValue('WB02');
  expect(address()).toHaveTextContent('?search=WB02');
});

it('cancels a pending typed search when Back restores another search', async () => {
  mount();
  fireEvent.change(input(), { target: { value: 'unfinished' } });
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  await settle();
  expect(input()).toHaveValue('WB01');
  expect(address()).toHaveTextContent('?search=WB01');
});

it('debounces typing, trims the query, preserves filters and resets pagination', async () => {
  mount(['/auto-trips?search=WB01&status=OPEN&page=3']);
  fireEvent.change(input(), { target: { value: '  WB03  ' } });
  expect(address()).toHaveTextContent('search=WB01');
  await waitFor(() => expect(address()).toHaveTextContent('search=WB03'));
  expect(address()).toHaveTextContent('status=OPEN');
  expect(address()).not.toHaveTextContent('page=');
});

it('keeps a filter changed while typing and clears the URL search when the input is cleared', async () => {
  mount(['/auto-trips?search=WB01']);
  fireEvent.change(input(), { target: { value: 'WB03' } });
  fireEvent.click(screen.getByRole('button', { name: 'On the road' }));
  await waitFor(() => expect(address()).toHaveTextContent('search=WB03'));
  expect(address()).toHaveTextContent('status=OPEN');
  fireEvent.change(input(), { target: { value: '' } });
  await waitFor(() => expect(address()).not.toHaveTextContent('search='));
  expect(address()).toHaveTextContent('status=OPEN');
});

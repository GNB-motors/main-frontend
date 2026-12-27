import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import usePlaceLists from './usePlaceLists.js';
import SaveToListButton from './SaveToListButton.jsx';

const api = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  addItem: vi.fn(),
  removeItem: vi.fn(),
}));
vi.mock('./placeListsApi.js', () => ({ default: api }));

const site = {
  id: 'site:s1',
  sourceId: 's1',
  source: 'site',
  status: 'CONFIRMED',
  name: 'Kolaghat Plant',
  type: 'PLANT',
  lat: 22.5,
  lng: 88.3,
};

const emptyList = { id: 'l1', name: 'Favourites', color: '#3b82f6', items: [] };

function Harness({ place = site }) {
  const placeLists = usePlaceLists({ enabled: true });
  return (
    <div data-testid="panel">
      <SaveToListButton place={place} placeLists={placeLists} />
    </div>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  api.list.mockResolvedValue([emptyList]);
  api.addItem.mockResolvedValue({
    ...emptyList,
    items: [
      {
        id: 'i1',
        name: 'Kolaghat Plant',
        lat: 22.5,
        lng: 88.3,
        category: 'PLANT',
        source: 'SITE',
        sourceId: 's1',
      },
    ],
  });
  api.removeItem.mockResolvedValue(emptyList);
  api.create.mockResolvedValue({ id: 'l2', name: 'Favourites', color: '#10b981', items: [] });
});

describe('SaveToListButton', () => {
  it('offers the lists once it is opened', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(screen.getByText('Favourites')).toBeTruthy());
    expect(screen.getByRole('checkbox')).toBeTruthy();
  });

  it('saves the place into a list that is ticked', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(screen.getByRole('checkbox')).toBeTruthy());
    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() =>
      expect(api.addItem).toHaveBeenCalledWith('l1', {
        name: 'Kolaghat Plant',
        lat: 22.5,
        lng: 88.3,
        source: 'SITE',
        category: 'PLANT',
        sourceId: 's1',
      }),
    );
  });

  it('says the place is saved once it is in a list', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(screen.getByRole('checkbox')).toBeTruthy());
    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /save/i }).className).toContain('is-saved'),
    );
  });

  it('takes the place back out of a list that is unticked', async () => {
    api.list.mockResolvedValue([
      {
        ...emptyList,
        items: [
          {
            id: 'i1',
            name: 'Kolaghat Plant',
            lat: 22.5,
            lng: 88.3,
            source: 'SITE',
            sourceId: 's1',
          },
        ],
      },
    ]);
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(screen.getByRole('checkbox')).toBeTruthy());
    expect(screen.getByRole('checkbox')).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() => expect(api.removeItem).toHaveBeenCalledWith('l1', 'i1'));
  });

  it('says under which name the spot is already saved', async () => {
    api.list.mockResolvedValue([
      {
        ...emptyList,
        items: [{ id: 'i1', name: 'Plant gate', lat: 22.5001, lng: 88.3, source: 'PIN' }],
      },
    ]);
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(screen.getByRole('checkbox')).toBeChecked());
    expect(screen.getByText('This spot is saved here as “Plant gate”')).toBeTruthy();
  });

  it('creates a list and saves the place into it in one go', async () => {
    api.create.mockResolvedValue({ id: 'l2', name: 'Depots', color: '#10b981', items: [] });
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /create list/i })).toBeTruthy());
    fireEvent.change(screen.getByLabelText('New list name'), { target: { value: 'Depots' } });
    fireEvent.click(screen.getByRole('button', { name: /create list/i }));
    await waitFor(() => expect(api.create).toHaveBeenCalledWith({ name: 'Depots' }));
    await waitFor(() => expect(api.addItem).toHaveBeenCalledWith('l2', expect.any(Object)));
  });

  it('opens the box on top of the page, so the panel cannot cut it off', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    const box = await screen.findByRole('dialog');
    expect(screen.getByTestId('panel').contains(box)).toBe(false);
  });

  it('closes the popover when Escape is pressed', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(screen.getByRole('dialog')).toBeTruthy());
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('says nothing for a place that cannot be put on a map', () => {
    const { container } = render(<Harness place={{ name: 'Nowhere' }} />);
    expect(container.querySelector('.pl-save__button')).toBeNull();
  });
});

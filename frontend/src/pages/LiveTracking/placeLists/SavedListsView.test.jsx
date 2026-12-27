import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import usePlaceLists from './usePlaceLists.js';
import SavedListsView from './SavedListsView.jsx';

const api = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  addItem: vi.fn(),
  removeItem: vi.fn(),
}));
vi.mock('./placeListsApi.js', () => ({ default: api }));

const lists = [
  {
    id: 'l1',
    name: 'Favourites',
    color: '#3b82f6',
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
  },
  { id: 'l2', name: 'Depots', color: '#10b981', items: [] },
];

function Harness({ canEdit = true, onPick = () => {} }) {
  const placeLists = usePlaceLists({ enabled: true });
  return <SavedListsView placeLists={placeLists} canEdit={canEdit} onPick={onPick} />;
}

beforeEach(() => {
  vi.resetAllMocks();
  api.list.mockResolvedValue(lists);
  api.update.mockResolvedValue(lists[0]);
  api.remove.mockResolvedValue(null);
  api.removeItem.mockResolvedValue({ ...lists[0], items: [] });
});

describe('SavedListsView', () => {
  it('lists the saved lists with what is in them', async () => {
    render(<Harness />);
    await waitFor(() => expect(screen.getByText('Favourites')).toBeTruthy());
    const row = screen.getByText('Favourites').closest('.pl-list');
    expect(row.querySelector('.pl-list__count').textContent).toBe('1');
    expect(screen.getByText('Depots')).toBeTruthy();
  });

  it.each([['with lists', lists], ['without lists', []]])('says what the tab is for, %s', async (_, rows) => {
    api.list.mockResolvedValue(rows);
    render(<Harness />);
    await waitFor(() => expect(screen.getByText(`${rows.length} lists`)).toBeTruthy());
    expect(screen.getByText(/Lists shared with your team/)).toBeTruthy();
  });

  it('says when there is nothing saved yet', async () => {
    api.list.mockResolvedValue([]);
    render(<Harness />);
    await waitFor(() =>
      expect(
        screen.getByText('No saved lists yet. Open any place on the map and press Save.'),
      ).toBeTruthy(),
    );
  });

  it('opens a list and puts the map on the place that was picked', async () => {
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    await waitFor(() => expect(screen.getByText('Favourites')).toBeTruthy());
    fireEvent.click(screen.getByText('Favourites'));
    const item = await screen.findByText('Kolaghat Plant');
    fireEvent.click(item);
    expect(onPick).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Kolaghat Plant', lat: 22.5, lng: 88.3, sourceId: 's1' }),
    );
  });

  it('renames a list for an owner', async () => {
    render(<Harness />);
    await waitFor(() => expect(screen.getByText('Favourites')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Rename Favourites' }));
    const input = screen.getByLabelText('Name of Favourites');
    fireEvent.change(input, { target: { value: 'Main plants' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('l1', { name: 'Main plants' }));
  });

  it('asks before deleting a list', async () => {
    render(<Harness />);
    await waitFor(() => expect(screen.getByText('Favourites')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Delete Favourites' }));
    expect(screen.getByText('Delete?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(api.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Favourites' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('l1'));
  });

  it('takes a place back out of a list', async () => {
    render(<Harness />);
    await waitFor(() => expect(screen.getByText('Favourites')).toBeTruthy());
    fireEvent.click(screen.getByText('Favourites'));
    await screen.findByText('Kolaghat Plant');
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Kolaghat Plant from Favourites' }),
    );
    await waitFor(() => expect(api.removeItem).toHaveBeenCalledWith('l1', 'i1'));
  });

  it('says so when a change did not work, and keeps the typed name', async () => {
    api.update.mockRejectedValue({ response: { status: 409 } });
    api.remove.mockRejectedValue(new Error('offline'));
    api.removeItem.mockRejectedValue(new Error('offline'));
    render(<Harness />);
    await waitFor(() => expect(screen.getByText('Favourites')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Rename Favourites' }));
    fireEvent.change(screen.getByLabelText('Name of Favourites'), { target: { value: 'Depots' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
    expect(screen.getByLabelText('Name of Favourites')).toHaveValue('Depots');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    fireEvent.click(screen.getByRole('button', { name: 'Delete Favourites' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not delete Favourites');
    expect(screen.getByText('Favourites')).toBeTruthy();

    fireEvent.click(screen.getByText('Favourites'));
    fireEvent.click(await screen.findByRole('button', { name: /Remove Kolaghat Plant/ }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Could not remove Kolaghat Plant'),
    );
  });

  it('shows nothing to change for anyone else', async () => {
    render(<Harness canEdit={false} />);
    await waitFor(() => expect(screen.getByText('Favourites')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Rename Favourites' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete Favourites' })).toBeNull();
    fireEvent.click(screen.getByText('Favourites'));
    await screen.findByText('Kolaghat Plant');
    expect(screen.queryByRole('button', { name: /Remove Kolaghat Plant/ })).toBeNull();
  });
});

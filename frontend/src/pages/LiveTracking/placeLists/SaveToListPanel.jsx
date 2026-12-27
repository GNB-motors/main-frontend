import { useMemo, useState } from 'react';
import { findItem, itemFromPlace, listColor, listsContaining } from './placeListsModel.js';
import './placeLists.css';

/**
 * SaveToListPanel — the org's lists with a tick box each, and a field for a
 * new one. A tick saves the place there, an empty box takes it back out. A
 * list created here gets the place straight away.
 */
export default function SaveToListPanel({ place, placeLists }) {
  const { lists = [], addItem, removeItem, createList } = placeLists || {};
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const item = useMemo(() => itemFromPlace(place), [place]);
  const savedIn = useMemo(() => listsContaining(lists, item), [lists, item]);
  if (!item) return null;

  const toggleInList = async (list) => {
    const existing = findItem(list, item);
    setBusy(true);
    setError('');
    try {
      if (existing) await removeItem(list.id, existing.id);
      else await addItem(list.id, item);
    } catch {
      setError('Could not save this place. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const createAndAdd = async (event) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    setError('');
    try {
      const list = await createList({ name });
      if (list) await addItem(list.id, item);
      setNewName('');
    } catch (err) {
      setError(
        err?.response?.status === 409
          ? 'A list with that name already exists.'
          : 'Could not create the list. Try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {lists.length === 0 ? (
        <p className="pl-save__empty">No lists yet. Create your first one below.</p>
      ) : (
        <ul className="pl-save__lists">
          {lists.map((list, index) => (
            <li key={list.id}>
              <label className="pl-save__row">
                <input
                  type="checkbox"
                  aria-label={list.name}
                  checked={savedIn.includes(list.id)}
                  disabled={busy}
                  onChange={() => toggleInList(list)}
                />
                <span
                  className="pl-save__dot"
                  style={{ background: listColor(list, index) }}
                  aria-hidden="true"
                />
                <span className="pl-save__name">{list.name}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <form className="pl-save__create" onSubmit={createAndAdd}>
        <input
          className="pl-save__input"
          value={newName}
          placeholder="New list name"
          aria-label="New list name"
          disabled={busy}
          onChange={(event) => setNewName(event.target.value)}
        />
        <button
          type="submit"
          className="pl-save__create-btn"
          aria-label="Create list"
          disabled={busy || !newName.trim()}
        >
          Create list
        </button>
      </form>
      {error ? (
        <p className="pl-save__error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}

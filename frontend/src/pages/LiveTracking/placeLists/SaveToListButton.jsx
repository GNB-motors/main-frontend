import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark } from 'lucide-react';
import { findItem, itemFromPlace, listColor, listsContaining } from './placeListsModel.js';
import './placeLists.css';

/**
 * SaveToListButton — put a place into one of the org's lists.
 *
 * The button says "Save" and is filled when the place is in any list already.
 * Opening it shows every list with a tick box: a tick saves the place there,
 * an empty box takes it back out. A list can also be created here, which
 * saves the place into it straight away.
 */
export default function SaveToListButton({
  place,
  placeLists,
  defaultOpen = false,
  className = '',
  onClose,
}) {
  const { lists = [], addItem, removeItem, createList } = placeLists || {};
  const [open, setOpen] = useState(defaultOpen);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef(null);

  const item = useMemo(() => itemFromPlace(place), [place]);
  const savedIn = useMemo(() => listsContaining(lists, item), [lists, item]);
  const saved = savedIn.length > 0;

  const close = useCallback(() => {
    setOpen(false);
    onClose?.();
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => {
      if (ref.current && !ref.current.contains(event.target)) close();
    };
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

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
    <div className={`pl-save${className ? ` ${className}` : ''}`} ref={ref}>
      <button
        type="button"
        className={`pd-action pl-save__button${saved ? ' is-saved' : ''}`}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Bookmark size={14} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
        Save
      </button>
      {open ? (
        <div className="pl-save__pop" role="dialog" aria-label="Save to a list">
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
          {error ? <p className="pl-save__error">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

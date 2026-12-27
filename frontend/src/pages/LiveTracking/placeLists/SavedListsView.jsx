import { useState } from 'react';
import { MapPin, Pencil, Trash2, X } from 'lucide-react';
import { listColor } from './placeListsModel.js';
import './placeLists.css';

/**
 * SavedListsView — the Saved tab of the Places rail.
 *
 * Every list the org owns, with what is in it. Clicking an item puts the map
 * on it, the same as picking a place from the Places list. Owners and
 * managers may rename a list, delete one, or take a single place back out.
 */

/** The shape the map understands: enough of a place to focus it. */
function placeLike(item) {
  return {
    id: item.id,
    name: item.name,
    lat: item.lat,
    lng: item.lng,
    category: item.category,
    source: item.source,
    sourceId: item.sourceId,
  };
}

export default function SavedListsView({ placeLists, canEdit = false, onPick }) {
  const { lists = [], loading, error, renameList, deleteList, removeItem } = placeLists || {};
  const [expanded, setExpanded] = useState({});
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmingId, setConfirmingId] = useState(null);
  const [failure, setFailure] = useState('');

  const toggle = (id) => setExpanded((current) => ({ ...current, [id]: !current[id] }));

  /** Do it, and say so when it did not work: the list stays as it was then. */
  const attempt = async (action, message) => {
    setFailure('');
    try {
      await action();
      return true;
    } catch (err) {
      setFailure(typeof message === 'function' ? message(err) : message);
      return false;
    }
  };

  const startRename = (list) => {
    setRenamingId(list.id);
    setRenameValue(list.name || '');
    setConfirmingId(null);
  };

  const submitRename = async (event) => {
    event.preventDefault();
    const name = renameValue.trim();
    const id = renamingId;
    if (!id || !name) {
      setRenamingId(null);
      return;
    }
    const done = await attempt(
      () => renameList(id, { name }),
      (err) =>
        err?.response?.status === 409
          ? 'A list with that name already exists.'
          : 'Could not rename the list. Try again.',
    );
    // On a failure the field stays open, so the typed name is not lost.
    if (done) setRenamingId(null);
  };

  const confirmDelete = async (list) => {
    setConfirmingId(null);
    await attempt(
      () => deleteList(list.id),
      `Could not delete ${list.name}. Nothing was changed. Try again.`,
    );
  };

  return (
    <div className="railview lt-places-list pl-lists">
      <div className="fhead">
        <div className="ftitle">
          <h2>Saved</h2>
          <div className="fsub">
            {loading
              ? 'Loading saved lists'
              : `${lists.length} ${lists.length === 1 ? 'list' : 'lists'}`}
          </div>
        </div>
      </div>

      <div className="flist">
        <p className="pl-lists__about">
          Lists shared with your team. Owners and managers can edit. Saved places show as pins on
          this map.
        </p>
        {failure ? (
          <p className="pl-lists__error" role="alert">
            {failure}
          </p>
        ) : null}
        {error ? <div className="fempty">Could not load your saved lists.</div> : null}
        {!error && !loading && lists.length === 0 ? (
          <div className="fempty">No saved lists yet. Open any place on the map and press Save.</div>
        ) : null}
        {!error && lists.map((list, index) => {
          const items = list.items || [];
          const isOpen = Boolean(expanded[list.id]);
          const color = listColor(list, index);
          return (
            <section key={list.id} className="pl-list">
              <div className="pl-list__head">
                <button
                  type="button"
                  className="pl-list__toggle"
                  aria-expanded={isOpen}
                  onClick={() => toggle(list.id)}
                >
                  <span className="pl-list__dot" style={{ background: color }} aria-hidden="true" />
                  <span className="pl-list__name">{list.name}</span>
                  <span className="pl-list__count">{items.length}</span>
                </button>
                {canEdit ? (
                  <span className="pl-list__tools">
                    <button
                      type="button"
                      className="pl-list__tool"
                      aria-label={`Rename ${list.name}`}
                      onClick={() => startRename(list)}
                    >
                      <Pencil size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="pl-list__tool"
                      aria-label={`Delete ${list.name}`}
                      onClick={() => setConfirmingId(list.id)}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </span>
                ) : null}
              </div>

              {renamingId === list.id ? (
                <form className="pl-list__rename" onSubmit={submitRename}>
                  <input
                    value={renameValue}
                    aria-label={`Name of ${list.name}`}
                    onChange={(event) => setRenameValue(event.target.value)}
                  />
                  <button type="submit">Save</button>
                  <button type="button" onClick={() => { setRenamingId(null); setFailure(''); }}>
                    Cancel
                  </button>
                </form>
              ) : null}

              {confirmingId === list.id ? (
                <div className="pl-list__confirm">
                  <span>Delete?</span>
                  <button type="button" onClick={() => confirmDelete(list)}>
                    Yes
                  </button>
                  <button type="button" onClick={() => setConfirmingId(null)}>
                    No
                  </button>
                </div>
              ) : null}

              {isOpen ? (
                <ul className="pl-list__items">
                  {items.length === 0 ? (
                    <li className="pl-list__empty">Nothing saved here yet.</li>
                  ) : null}
                  {items.map((item) => (
                    <li key={item.id} className="pl-list__row">
                      <button
                        type="button"
                        className="pl-list__item"
                        onClick={() => onPick?.(placeLike(item))}
                      >
                        <MapPin size={13} aria-hidden="true" />
                        <span>{item.name}</span>
                      </button>
                      {canEdit ? (
                        <button
                          type="button"
                          className="pl-list__remove"
                          aria-label={`Remove ${item.name} from ${list.name}`}
                          onClick={() =>
                            attempt(
                              () => removeItem(list.id, item.id),
                              `Could not remove ${item.name}. Try again.`,
                            )
                          }
                        >
                          <X size={13} aria-hidden="true" />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}

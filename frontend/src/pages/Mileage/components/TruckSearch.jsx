import React, { useId, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { truckLabel, truckMatches } from '../truckMatches';

/**
 * One field that is both a search box and a picker, styled like the hub's
 * other search boxes. Clicking it lists every truck; typing narrows the same
 * list in place (no second dropdown with its own search box). Arrow keys move
 * through it, Enter picks, Escape closes.
 */
export default function TruckSearch({
  trucks = [],
  value = '',
  onChange,
  loading = false,
  label = null,
  ariaLabel,
  id,
  className = '',
}) {
  const fallbackId = useId();
  const inputId = id || fallbackId;
  const listId = `${inputId}-matches`;
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = trucks.find((t) => t._id === value);
  const matches = truckMatches(trucks, query);

  const show = () => {
    setOpen(true);
    setQuery('');
    setActive(Math.max(0, trucks.indexOf(selected)));
  };
  // Closed but still focused, the field shows the chosen truck selected, so
  // the next keystroke replaces it with a fresh search.
  const close = () => {
    setOpen(false);
    setQuery('');
    inputRef.current?.select();
  };
  const pick = (truck) => {
    onChange?.(truck._id);
    close();
  };
  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) return show();
      if (!matches.length) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + matches.length) % matches.length);
    } else if (event.key === 'Enter') {
      if (!open || !matches.length) return;
      event.preventDefault();
      pick(matches[Math.min(active, matches.length - 1)]);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
    }
  };

  const field = (
    <div className={`mhub-truck-combo ${className}`.trim()}>
      <span className="mhub-search mhub-truck-search">
        <Search size={15} className="mhub-search-icon" aria-hidden />
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && matches.length ? `${listId}-${active}` : undefined}
          autoComplete="off"
          placeholder={
            loading
              ? 'Loading trucks…'
              : selected
                ? truckLabel(selected)
                : 'Search or choose a truck'
          }
          value={open ? query : selected ? truckLabel(selected) : ''}
          onFocus={show}
          onClick={() => !open && show()}
          onBlur={() => {
            setOpen(false);
            setQuery('');
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
      </span>
      {open && (
        <div id={listId} role="listbox" className="mhub-truck-matches" aria-label="Matching trucks">
          {matches.length ? (
            matches.map((t, i) => (
              <button
                type="button"
                key={t._id}
                id={`${listId}-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={i === active}
                className={`mhub-truck-match${t._id === value ? ' is-chosen' : ''}`}
                // Keep focus in the input so its blur does not close the list before the click.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(t)}
              >
                <span className="mhub-truck-plate">{t.registrationNumber}</span>
                {t.model && <span className="mhub-truck-model">{t.model}</span>}
              </button>
            ))
          ) : (
            <p className="mhub-truck-none">No truck matches “{query.trim()}”</p>
          )}
        </div>
      )}
    </div>
  );

  if (!label) return field;
  return (
    <div className="mhub-field mhub-search-field mhub-expected-truck">
      <label htmlFor={inputId}>{label}</label>
      {field}
    </div>
  );
}

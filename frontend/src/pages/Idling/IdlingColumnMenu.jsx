import { useEffect, useRef, useState } from 'react';
import { Columns3 } from 'lucide-react';
import { SPOT_COLUMNS } from './idlingSpotColumns.js';

/** Which columns the spots table shows. */
export default function IdlingColumnMenu({ hidden, onToggle }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <div className="idle-ml-col-wrap" ref={ref}>
      <button
        type="button"
        className="idle-ml-col-btn"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Columns3 size={14} aria-hidden="true" />
        Columns
      </button>
      {open ? (
        <div className="idle-ml-col-menu" role="menu">
          {SPOT_COLUMNS.map(({ key, label }) => (
            <label key={key} className="idle-ml-col-item">
              <input
                type="checkbox"
                aria-label={label}
                checked={!hidden.has(key)}
                onChange={() => onToggle(key)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}

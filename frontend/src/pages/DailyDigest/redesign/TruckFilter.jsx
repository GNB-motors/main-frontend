import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Truck } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { searchTrucks, spacedPlate, togglePick } from './truckFilterModel';

/**
 * "All trucks ▾": pick one truck or several. An empty pick is every truck.
 * The panel closes on Done, on Escape and on a click outside it.
 */
export default function TruckFilter({ options, picked, onChange }) {
  const { t } = useCopy(DIGEST_COPY);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const shown = searchTrucks(options, query);
  const label = !picked.length
    ? t('fAll0')
    : picked.length === 1
      ? spacedPlate(picked[0])
      : t('fMany', { n: picked.length });

  return (
    <div className="dr-filter" ref={boxRef}>
      <button
        type="button"
        className="dr-pill"
        data-on={picked.length || open ? true : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(!open)}
      >
        <Truck size={20} aria-hidden="true" />
        {label}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open ? (
        <div className="dr-filter-panel" role="dialog" aria-label={t('fTitle')}>
          <label htmlFor="dr-truck-search" style={{ fontSize: 13, fontWeight: 600 }}>
            {t('fTitle')}
          </label>
          <input
            id="dr-truck-search"
            type="search"
            aria-label={t('fSearch')}
            value={query}
            placeholder={t('fSearch')}
            onChange={(e) => setQuery(e.target.value)}
          />
          <label className="dr-check dr-check--all">
            <input
              type="checkbox"
              aria-label={t('fAll', { n: options.length })}
              checked={!picked.length}
              onChange={() => onChange([])}
            />
            {t('fAll', { n: options.length })}
          </label>
          <div className="dr-filter-list">
            {shown.map((reg) => (
              <label key={reg} className="dr-check">
                <input
                  type="checkbox"
                  aria-label={spacedPlate(reg)}
                  checked={picked.includes(reg)}
                  onChange={() => onChange(togglePick(picked, reg))}
                />
                <span className="dr-plate">{spacedPlate(reg)}</span>
              </label>
            ))}
            {!shown.length ? <p className="dr-muted">{t('fNone')}</p> : null}
          </div>
          <div className="dr-filter-foot">
            <button type="button" className="dr-btn" onClick={() => onChange([])}>
              {t('fClear')}
            </button>
            <button type="button" className="dr-btn dr-btn--primary" onClick={() => setOpen(false)}>
              {t('fDone')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

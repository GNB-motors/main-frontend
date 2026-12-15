import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ChevronDown, Truck } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import { STATUS_CONFIG } from '../../LiveTracking/statusPalettes';
import DIGEST_COPY from './copy';
import { MATRIX_STATUSES, truckMatrix } from './digestRedesignModel';
import { DrEmpty, DrSkeleton } from './DrState';
import { count } from './drFormat';
import { keepPicked, spacedPlate } from './truckFilterModel';

const SHOWN = 12;

/** Live Tracking status palette so truck tiles match the Live Tracking top bar. */
const LIVE_STATUS_COLOR = {
  moving: STATUS_CONFIG.Moving.color,
  idling: STATUS_CONFIG.Idling.color,
  stopped: STATUS_CONFIG.Stopped.color,
  offline: STATUS_CONFIG.Offline.color,
};

export function TruckPlates({ items }) {
  const { t } = useCopy(DIGEST_COPY);
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  return (
    <div className="dr-truck-plates">
      {(all ? items : items.slice(0, SHOWN)).map((item) => (
        <Link key={item.reg} to={`/vehicles/${encodeURIComponent(item.reg)}`} className="dr-chip">
          {spacedPlate(item.reg)}
          {item.silent ? <span className="dr-small">{item.silent}</span> : null}
        </Link>
      ))}
      {items.length > SHOWN ? (
        <button type="button" className="dr-work-action" onClick={() => setAll(!all)}>
          {all ? t('fewer') : t('more', { n: count(items.length - SHOWN) })}
        </button>
      ) : null}
    </div>
  );
}

export default function TruckMatrix({ vehicles, picked, loading, error = false, onRetry = null }) {
  const { t } = useCopy(DIGEST_COPY);
  const [open, setOpen] = useState(null);
  const panelId = useId();
  const { boxes, counts } = truckMatrix(
    keepPicked(vehicles || [], picked, (vehicle) => vehicle.plate),
  );
  const active = open && counts[open] > 0 ? open : null;

  if (!boxes.length) {
    if (loading) {
      return (
        <div className="dr-truck-status" aria-busy="true" aria-label={t('trkLoading')}>
          <DrSkeleton width="62%" height={13} />
          <ul className="dr-truck-status-grid">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="dr-truck-status-tile" style={{ '--truck-status': '#9CA3AF' }}>
                <DrSkeleton width="72%" height={13} />
                <DrSkeleton width={40} height={24} />
                <DrSkeleton width={96} height={30} radius={8} />
              </li>
            ))}
          </ul>
        </div>
      );
    }
    if (error) {
      return (
        <DrEmpty
          icon={AlertCircle}
          title={t('trkFail')}
          reason={t('trkNoLiveSub')}
          tone="bad"
          action={
            onRetry ? (
              <button type="button" className="dr-work-action" onClick={onRetry}>
                {t('retry')}
              </button>
            ) : null
          }
        />
      );
    }
    return <DrEmpty icon={Truck} title={t('trkNoLive')} reason={t('trkNoLiveSub')} />;
  }

  return (
    <div className="dr-truck-status">
      <p className="dr-small">{t('mSub', { n: count(boxes.length) })}</p>
      <ul className="dr-truck-status-grid">
        {MATRIX_STATUSES.map((status) => {
          const name = t(`m_${status}`);
          const isOpen = active === status;
          const action = t(isOpen ? 'hideTrucks' : 'showTrucks');
          return (
            <li
              key={status}
              className="dr-truck-status-tile"
              data-active={isOpen || undefined}
              style={{ '--truck-status': LIVE_STATUS_COLOR[status] }}
            >
              <span className="dr-truck-status-name">
                <span className="dr-truck-status-dot" aria-hidden="true" />
                {name}
              </span>
              <strong>{count(counts[status])}</strong>
              {counts[status] > 0 ? (
                <button
                  type="button"
                  className="dr-work-action"
                  aria-label={`${action} · ${name}`}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpen(isOpen ? null : status)}
                >
                  {action}
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    style={{ transform: isOpen ? 'rotate(180deg)' : undefined }}
                  />
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div id={panelId} className="dr-truck-check" hidden={!active}>
        {active ? (
          <>
            <h3>{t(`m_${active}`)}</h3>
            <TruckPlates key={active} items={boxes.filter((box) => box.status === active)} />
          </>
        ) : null}
      </div>
    </div>
  );
}

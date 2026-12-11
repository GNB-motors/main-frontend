import { useState } from 'react';
import { Link } from 'react-router-dom';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { count } from './drFormat';
import { keepPicked, spacedPlate } from './truckFilterModel';
import TruckMatrix from './TruckMatrix';

const SHOWN = 12;
const truckTo = (reg) => `/vehicles/${encodeURIComponent(reg)}`;

function Plates({ items, limit = SHOWN }) {
  const { t } = useCopy(DIGEST_COPY);
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  const shown = all ? items : items.slice(0, limit);
  return (
    <div className="dr-row" style={{ gap: 6 }}>
      {shown.map((it) => (
        <Link key={it.reg} to={truckTo(it.reg)} className="dr-chip">
          {spacedPlate(it.reg)}
          {it.silent ? <span className="dr-small">{it.silent}</span> : null}
        </Link>
      ))}
      {items.length > limit ? (
        <button type="button" className="dr-chip" onClick={() => setAll(!all)}>
          {all ? t('fewer') : t('more', { n: items.length - limit })}
        </button>
      ) : null}
    </div>
  );
}

/** "Trucks needing attention": data health counts, the truck grid, then stuck, never reported, links. */
export default function TrucksCard({ groups, health, vehicles, picked, loading }) {
  const { t } = useCopy(DIGEST_COPY);
  const stuck = keepPicked(groups.stuck, picked);
  const never = keepPicked(groups.neverReported, picked);
  const nothing = !stuck.length && !never.length && !groups.feeds.length;

  const tiles = [
    { key: 'trucks', value: health.trucks, label: t('hTrucks') },
    { key: 'nodata', value: health.trucksNoData, label: t('hNoData'), tone: 'bad' },
    { key: 'dark', value: health.trucksDark, label: t('hDark'), tone: 'watch' },
    { key: 'feeds', value: health.vendorFeedsFailing, label: t('hFeeds'), tone: 'bad' },
  ];

  return (
    <section className="dr-card" aria-labelledby="dr-trk-h" style={{ order: 4 }}>
      <div className="dr-spread">
        <h2 id="dr-trk-h">{t('trkTitle')}</h2>
        <Link to="/live-tracking" className="dr-link">
          {t('liveMap')}
        </Link>
      </div>
      <div className="dr-health-tiles">
        {tiles.map((tile) => (
          <div
            key={tile.key}
            className="dr-health-tile"
            data-tone={tile.value > 0 ? tile.tone : undefined}
          >
            <strong>{count(tile.value)}</strong>
            <span>{tile.label}</span>
          </div>
        ))}
      </div>
      <TruckMatrix vehicles={vehicles} picked={picked} />
      {loading ? <p className="dr-muted">…</p> : null}
      {!loading && nothing ? <p className="dr-muted">{t('trkNone')}</p> : null}
      {stuck.length ? (
        <div className="dr-group">
          <p className="dr-group-title">
            <span className="dr-dot" aria-hidden="true" />
            {t('gStuck', { n: count(picked.length ? stuck.length : groups.stuckCount) })}
          </p>
          <p className="dr-small">{t('gStuckL')}</p>
          <Plates items={stuck} />
        </div>
      ) : null}
      {never.length ? (
        <div className="dr-group">
          <p className="dr-group-title">
            <span className="dr-dot" data-tone="bad" aria-hidden="true" />
            {t('gNever', { n: count(never.length) })}
          </p>
          <p className="dr-small">{t('gNeverL')}</p>
          <Plates items={never} />
        </div>
      ) : null}
      {groups.feeds.length ? (
        <div className="dr-group">
          <p className="dr-group-title">
            <span className="dr-dot" data-tone="bad" aria-hidden="true" />
            {t('gFeed', { n: count(groups.feeds.length) })}
          </p>
          {groups.feeds.map((f) => (
            <p key={f.key} className="dr-small">
              {f.failedPulls != null ? t('gFeedL', { n: f.failedPulls }) : null}
              {f.reason ? ` · ${f.reason}` : ''}
            </p>
          ))}
          <Link to="/settings/fleetedge-accounts" className="dr-link">
            {t('wAccounts')}
          </Link>
        </div>
      ) : null}
    </section>
  );
}

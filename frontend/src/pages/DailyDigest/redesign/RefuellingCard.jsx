import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import useApi from '../../../hooks/useApi';
import OwnerValueService from '../../../services/OwnerValueService';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { count, decimal, inr } from './drFormat';
import { keepPicked, spacedPlate } from './truckFilterModel';

const SHOWN = 4;
const STATUSES = ['VERIFIED', 'FLAGGED', 'UNASSESSED', 'UNVERIFIED', 'SLIP_ONLY', 'SENSOR_GLITCH'];
const COUNT_KEY = {
  VERIFIED: 'verified',
  FLAGGED: 'flagged',
  UNASSESSED: 'unassessed',
  UNVERIFIED: 'unverified',
  SLIP_ONLY: 'slipOnly',
  SENSOR_GLITCH: 'sensorGlitch',
};

/** "08:15" in IST. */
const timeOf = (at) =>
  new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(at));

/**
 * Refuelling of the picked day: total spend and litres, how many refills
 * matched a bill, then the refills themselves, each labelled with its
 * bill-match class. "Show all refills" lists every one, gauge glitches last.
 */
export default function RefuellingCard({ day, picked, refreshTick, lowTank }) {
  const { t } = useCopy(DIGEST_COPY);
  const [open, setOpen] = useState(false);
  const day$ = useApi(
    (signal) => OwnerValueService.getRefuellingDay({ day, trucks: picked }, signal),
    [day, picked.join(','), refreshTick],
  );
  const data = day$.data;
  const rows = keepPicked(data?.rows || [], picked, (r) => r.vehicleNumber);
  const shown = open ? rows : rows.filter((r) => r.counted).slice(0, SHOWN);

  return (
    <div className="dr-card">
      <h3>{t('refuelTitle')}</h3>
      {!data && day$.loading ? <p className="dr-muted">…</p> : null}
      {!data && day$.error ? (
        <p className="dr-muted">
          {t('refuelFail')}{' '}
          <button type="button" className="dr-link" onClick={day$.refetch}>
            {t('retry')}
          </button>
        </p>
      ) : null}
      {data && !data.rows.length ? <p className="dr-muted">{t('refuelNoneDay')}</p> : null}
      {data && data.rows.length ? (
        <>
          <div>
            <p className="dr-big">{inr(data.spendInr)}</p>
            <p style={{ fontSize: 13 }}>
              {t('refuelLine', { n: count(data.refuels), l: count(data.litres) })}
            </p>
            {data.estimatedInr > 0 ? (
              <p className="dr-small">
                {t('refuelMoney', { b: count(data.billedInr), e: count(data.estimatedInr) })}
              </p>
            ) : null}
            {data.unpriced > 0 ? (
              <p className="dr-small">{t('refuelUnpriced', { n: data.unpriced })}</p>
            ) : null}
          </div>
          <ul className="dr-rf-classes">
            {STATUSES.filter((s) => data.counts[COUNT_KEY[s]] > 0).map((s) => (
              <li key={s} data-status={s}>
                <strong>{count(data.counts[COUNT_KEY[s]])}</strong> {t(`rf_${s}`)}
              </li>
            ))}
          </ul>
          <ul className="dr-rf-list">
            {shown.map((r) => (
              <li key={r.id} data-counted={r.counted || undefined}>
                <span className="dr-rf-main">
                  <Link
                    to={`/vehicles/${encodeURIComponent(r.vehicleNumber || '')}`}
                    className="dr-plate"
                  >
                    {spacedPlate(r.vehicleNumber)}
                  </Link>
                  <span className="dr-small">
                    {timeOf(r.at)}
                    {r.station ? ` · ${r.station}` : ''}
                  </span>
                </span>
                <span className="dr-rf-amount">
                  <strong>{r.litres == null ? '—' : `${decimal(r.litres)} L`}</strong>
                  <span className="dr-small">
                    {r.amountInr == null
                      ? '—'
                      : r.amountSource === 'ESTIMATE'
                        ? `≈ ${inr(r.amountInr)} ${t('estimateMark')}`
                        : inr(r.amountInr)}
                  </span>
                </span>
                <span className="dr-rf-class" data-status={r.status}>
                  {t(`rf_${r.status}`)}
                  {r.differenceL != null && r.status !== 'VERIFIED' ? (
                    <span className="dr-small">
                      {t('refuelDiff', {
                        d: `${r.differenceL > 0 ? '+' : ''}${decimal(r.differenceL)}`,
                      })}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
          {rows.length > shown.length || open ? (
            <button
              type="button"
              className="dr-toggle"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? t('refuelShowFewer') : t('refuelShowAll', { n: rows.length })}
              <ChevronDown size={15} aria-hidden="true" data-open={open || undefined} />
            </button>
          ) : null}
        </>
      ) : null}
      {lowTank ? <p className="dr-small">{lowTank}</p> : null}
    </div>
  );
}

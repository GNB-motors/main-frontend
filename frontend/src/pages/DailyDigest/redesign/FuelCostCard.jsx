import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import DigestLink from '../DigestLink';
import DIGEST_COPY from './copy';
import { decimal, inr, minutes } from './drFormat';
import { keepPicked, spacedPlate } from './truckFilterModel';
import MoneyOutBlock from './MoneyOutBlock';

const PART_LABEL = { excessIdling: 'partIdling', fuelOverModel: 'partDiesel' };
const PART_WHAT = { excessIdling: 'idleWhat', fuelOverModel: 'dieselWhat' };

function truckLink(key, reg) {
  const plate = encodeURIComponent(reg);
  return key === 'fuelOverModel'
    ? `/intelligence?tab=fuel&fuelView=drain&vehicle=${plate}`
    : `/intelligence?tab=idling&idleSubview=instances&vehicle=${plate}`;
}

/** One part (idling, extra diesel): its total, and its trucks behind "Show trucks". */
function Part({ part, sum, picked, day, open, onToggle }) {
  const { t } = useCopy(DIGEST_COPY);
  const trucks = keepPicked(part.trucks, picked);
  const detail = (tk) =>
    tk.excessL != null
      ? tk.normalL > 0
        ? t('overNormal', { x: decimal(tk.excessL), n: decimal(tk.normalL) })
        : t('overOnly', { x: decimal(tk.excessL) })
      : tk.durationMin != null
        ? t('idleFor', { d: minutes(tk.durationMin) })
        : '';

  return (
    <div className="dr-part">
      <div className="dr-part-head">
        <span>{PART_LABEL[part.key] ? t(PART_LABEL[part.key]) : part.key}</span>
        <strong>{inr(part.rupees)}</strong>
      </div>
      {PART_WHAT[part.key] ? <p className="dr-small">{t(PART_WHAT[part.key])}</p> : null}
      <div className="dr-bar" aria-hidden="true">
        <span style={{ width: `${Math.round(part.share * 100)}%` }} />
      </div>
      {sum > 0 && part.rupees != null ? (
        <p className="dr-small">{t('partShare', { pct: Math.round((part.rupees / sum) * 100) })}</p>
      ) : null}
      {part.trucks.length ? (
        <button type="button" className="dr-toggle" aria-expanded={open} onClick={onToggle}>
          {open ? t('hideTrucks') : `${t('showTrucks')} (${part.trucks.length})`}
          <ChevronDown size={15} aria-hidden="true" data-open={open || undefined} />
        </button>
      ) : null}
      {open ? (
        <div>
          <p className="dr-small" style={{ paddingBottom: 4 }}>
            {t('topTrucks')}
          </p>
          {trucks.map((tk) => (
            <DigestLink
              key={tk.reg}
              to={truckLink(part.key, tk.reg)}
              day={day}
              className="dr-truck-row"
            >
              <span className="dr-plate">{spacedPlate(tk.reg)}</span>
              <span>{detail(tk)}</span>
              <span>{inr(tk.rupees)}</span>
            </DigestLink>
          ))}
          {picked.length && !trucks.length ? <p className="dr-muted">{t('fNone')}</p> : null}
          {part.action ? (
            <details style={{ paddingTop: 8, fontSize: 13 }}>
              <summary>
                {t('whyFlagged')}
                {part.partial ? ` · ${t('incomplete')}` : ''}
              </summary>
              {part.key === 'fuelOverModel' ? <p className="dr-small">{t('comparedTo')}</p> : null}
              <p style={{ marginTop: 6 }}>{part.action}</p>
            </details>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** "Extra fuel costs to review": the day's estimated diesel loss, part by part. */
export default function FuelCostCard({ cost, brief$, money, picked, day }) {
  const { t } = useCopy(DIGEST_COPY);
  // One part open at a time: closed, the parts sit side by side and fill the card.
  const [openKey, setOpenKey] = useState(null);
  let body;
  if (brief$.loading && !brief$.data) body = <p className="dr-muted">…</p>;
  else if (brief$.error)
    body = (
      <p className="dr-muted">
        {brief$.error?.status === 403 ? t('lossNoRole') : t('lossFail')}{' '}
        {brief$.error?.status === 403 ? null : (
          <button type="button" className="dr-link" onClick={brief$.refetch}>
            {t('retry')}
          </button>
        )}
      </p>
    );
  else if (cost.total == null) body = <p className="dr-muted">{t('lossNotCounted')}</p>;
  else
    body = (
      <>
        <div className="dr-row" style={{ alignItems: 'baseline', gap: '4px 12px' }}>
          <span className="dr-huge" style={{ color: 'var(--dr-bad)' }}>
            {inr(cost.total)}
          </span>
          <span className="dr-muted">{t('lossBig')}</span>
          {cost.partial ? <span className="dr-tag">{t('incomplete')}</span> : null}
        </div>
        {cost.overlap > 0 ? (
          <div className="dr-math">
            <div>
              <span>{t('mathBoth')}</span>
              <strong>{inr(cost.sum)}</strong>
            </div>
            <div>
              <span>{t('mathTwice')}</span>
              <strong>−{inr(cost.overlap)}</strong>
            </div>
            <div className="dr-math-total">
              <span>{t('kLost')}</span>
              <strong>{inr(cost.total)}</strong>
            </div>
            <span className="dr-small">{t('mathRule')}</span>
          </div>
        ) : null}
        {!cost.parts.length || !(cost.total > 0) ? (
          <p className="dr-muted">{t('lossNone')}</p>
        ) : (
          <div className="dr-parts" data-open={openKey ? true : undefined}>
            {cost.parts.map((part) => (
              <Part
                key={part.key}
                part={part}
                sum={cost.sum}
                picked={picked}
                day={day}
                open={openKey === part.key}
                onToggle={() => setOpenKey(openKey === part.key ? null : part.key)}
              />
            ))}
          </div>
        )}
      </>
    );

  return (
    <section
      id="dr-fuel-cost"
      className="dr-card dr-card--red"
      aria-labelledby="dr-fuel-cost-h"
      style={{ order: 1 }}
    >
      <h2 id="dr-fuel-cost-h">{t('lossTitle')}</h2>
      {body}
      <MoneyOutBlock money={money} />
    </section>
  );
}

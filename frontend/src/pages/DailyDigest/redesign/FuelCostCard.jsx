import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { inr } from './drFormat';
import FuelTruckList from './FuelTruckList';
import { diesel7DayLine, idleCostLine, partUnchecked } from './fuelCostText';
import IdleCoverageNotes from './IdleCoverageNotes';
import { keepPicked } from './truckFilterModel';
import MoneyOutBlock from './MoneyOutBlock';

const PART_LABEL = { excessIdling: 'partIdling', fuelOverModel: 'partDiesel' };
const PART_WHAT = { excessIdling: 'idleWhat', fuelOverModel: 'dieselWhat' };
const PART_UNCHECKED = { excessIdling: 'notMeasured', fuelOverModel: 'notCompared' };

/** A server that says how many trucks it checked: its ₹0 can be told from "not checked". */
const saysWhatWasChecked = (part) => Boolean(part.compared || part.measured);

/** What the extra diesel of the day cost, from which trucks, and what could not be checked. */
export default function FuelCostCard({ cost, brief$, money, picked, day }) {
  const { t } = useCopy(DIGEST_COPY);
  const [openKey, setOpenKey] = useState(null);
  const truckPanelId = useId();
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
  else if (cost.total == null && !cost.parts.some(partUnchecked))
    body = <p className="dr-muted">{t('lossNotCounted')}</p>;
  else {
    const parts = cost.parts.map((part) => ({
      ...part,
      label: PART_LABEL[part.key] ? t(PART_LABEL[part.key]) : part.key,
      trucks: keepPicked(part.trucks, picked),
    }));
    const openPart = parts.find((part) => part.key === openKey && part.trucks.length);
    body = (
      <>
        <div className="dr-fuel-total">
          <strong className="dr-huge">
            {cost.total == null ? t('notMeasured') : inr(cost.total)}
          </strong>
          <span className="dr-muted">
            {cost.total == null ? t('lossNotChecked') : t('lossBig')}
          </span>
          {cost.partial ? <span className="dr-tag">{t('incomplete')}</span> : null}
        </div>
        {cost.total === 0 ? <p className="dr-muted">{t('lossNone')}</p> : null}
        {!parts.length || !(cost.total > 0 || parts.some(saysWhatWasChecked)) ? null : (
          <>
            <div className="dr-parts">
              {parts.map((part) => {
                const open = openPart?.key === part.key;
                const checked = diesel7DayLine(part) || idleCostLine(part);
                return (
                  <article className="dr-part" key={part.key} data-active={open || undefined}>
                    <div className="dr-part-head">
                      <h3>{part.label}</h3>
                      <strong className="dr-part-amount">
                        {partUnchecked(part) ? t(PART_UNCHECKED[part.key]) : inr(part.rupees)}
                      </strong>
                    </div>
                    {PART_WHAT[part.key] ? (
                      <p className="dr-small">{t(PART_WHAT[part.key])}</p>
                    ) : null}
                    {checked ? <p className="dr-small">{t(checked[0], checked[1])}</p> : null}
                    {part.trucks.length ? (
                      <button
                        type="button"
                        className="dr-toggle"
                        aria-expanded={open}
                        aria-controls={truckPanelId}
                        onClick={() => setOpenKey(open ? null : part.key)}
                      >
                        <span className="dr-toggle-text">
                          {open ? t('hideTrucks') : `${t('showTrucks')} (${part.trucks.length})`}
                        </span>
                        <ChevronDown size={16} aria-hidden="true" data-open={open || undefined} />
                      </button>
                    ) : null}
                  </article>
                );
              })}
            </div>
            <div
              className="dr-fuel-detail dr-drawer"
              id={truckPanelId}
              data-open={openPart ? '' : undefined}
              inert={!openPart || undefined}
              aria-hidden={!openPart}
            >
              <div className="dr-drawer-inner">
                {openPart ? (
                  <FuelTruckList
                    key={openPart.key}
                    part={openPart}
                    day={day}
                    title={openPart.label}
                  />
                ) : null}
              </div>
            </div>
          </>
        )}
        {cost.overlap > 0 ? (
          <details className="dr-fuel-explanation">
            <summary>{t('howTotal')}</summary>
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
              <p className="dr-small">{t('mathRule')}</p>
            </div>
          </details>
        ) : null}
      </>
    );
  }

  return (
    <section
      id="dr-fuel-cost"
      className="dr-card dr-fuel-overview"
      aria-labelledby="dr-fuel-cost-h"
    >
      <h2 id="dr-fuel-cost-h">{t('lossTitle')}</h2>
      {body}
      {cost.parts
        .filter((part) => part.key === 'excessIdling')
        .map((part) => (
          <IdleCoverageNotes key={part.key} part={part} picked={picked} day={day} />
        ))}
      <MoneyOutBlock money={money} />
    </section>
  );
}

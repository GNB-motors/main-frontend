import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui/table';
import { overLimitText, shortStopsText } from '../../Idling/idlingText';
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
    : `/idling?vehicle=${plate}`;
}

function TruckList({ part, day, title }) {
  const { t } = useCopy(DIGEST_COPY);
  const detail = (truck) => {
    if (truck.excessL != null) {
      return truck.normalL > 0
        ? t('overNormal', { x: decimal(truck.excessL), n: decimal(truck.normalL) })
        : t('overOnly', { x: decimal(truck.excessL) });
    }
    return truck.durationMin != null ? t('idleFor', { d: minutes(truck.durationMin) }) : '';
  };

  return (
    <>
      <div className="dr-drawer-head">
        <strong>{t('trucksFor', { part: title })}</strong>
        <span className="dr-small">{part.trucks.length}</span>
      </div>
      <Table className="dr-table">
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{t('colTruck')}</TableHead>
            <TableHead scope="col">{t('colDetail')}</TableHead>
            <TableHead scope="col" className="dr-num">
              {t('colAmount')}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {part.trucks.map((truck) => (
            <TableRow key={truck.reg}>
              <TableCell>
                <DigestLink to={truckLink(part.key, truck.reg)} day={day} className="dr-plate">
                  {spacedPlate(truck.reg)}
                </DigestLink>
              </TableCell>
              <TableCell>
                <span className="dr-where">{detail(truck)}</span>
              </TableCell>
              <TableCell className="dr-num">{inr(truck.rupees)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {part.action ? (
        <details className="dr-fuel-explanation">
          <summary>
            {t('whyFlagged')}
            {part.partial ? ` · ${t('incomplete')}` : ''}
          </summary>
          {part.key === 'fuelOverModel' ? <p>{t('comparedTo')}</p> : null}
          <p>{part.action}</p>
        </details>
      ) : null}
    </>
  );
}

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
  else if (cost.total == null) body = <p className="dr-muted">{t('lossNotCounted')}</p>;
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
          <strong className="dr-huge">{inr(cost.total)}</strong>
          <span className="dr-muted">{t('lossBig')}</span>
          {cost.partial ? <span className="dr-tag">{t('incomplete')}</span> : null}
        </div>
        {!parts.length || !(cost.total > 0) ? (
          <p className="dr-muted">{t('lossNone')}</p>
        ) : (
          <>
            <div className="dr-parts">
              {parts.map((part) => {
                const open = openPart?.key === part.key;
                return (
                  <article className="dr-part" key={part.key} data-active={open || undefined}>
                    <div className="dr-part-head">
                      <h3>{part.label}</h3>
                      <strong className="dr-part-amount">{inr(part.rupees)}</strong>
                    </div>
                    {PART_WHAT[part.key] ? (
                      <p className="dr-small">{t(PART_WHAT[part.key])}</p>
                    ) : null}
                    {part.key === 'excessIdling' && part.measuredHours != null ? (
                      <p className="dr-small">
                        Cost covers {decimal(part.measuredHours + (part.estimatedHours || 0))} h in{' '}
                        {overLimitText(part.idleThresholdMin)}.
                      </p>
                    ) : null}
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
                  <TruckList key={openPart.key} part={openPart} day={day} title={openPart.label} />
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
      {cost.parts.map((part) => (
        <div key={part.key} className="dr-small dr-fuel-coverage">
          {part.unpricedHours > 0 ? (
            <p>{decimal(part.unpricedHours)} h of excess idling remain unpriced.</p>
          ) : null}
          {part.shortStops?.stops > 0 ? (
            <p>{shortStopsText({ ...part.shortStops, limitMin: part.idleThresholdMin })}</p>
          ) : null}
          {part.ignitionHours > 0 ? (
            <p>
              {decimal(part.ignitionHours)} h key on · potential cost {inr(part.potentialRupees)}.{' '}
              Engine running is unconfirmed; excluded from the total above.
              {part.unpricedIgnitionHours > 0
                ? ` ${decimal(part.unpricedIgnitionHours)} h of key-on time remain unpriced.`
                : ''}
            </p>
          ) : null}
          {part.unverifiedHours > 0 ? (
            <p>
              {decimal(part.unverifiedHours)} h of unverified stop time; no fuel cost calculated.
            </p>
          ) : null}
        </div>
      ))}
      <MoneyOutBlock money={money} />
    </section>
  );
}

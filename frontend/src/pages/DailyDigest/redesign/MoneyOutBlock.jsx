import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import useCopy from '../../../i18n/useCopy';
import DIGEST_COPY from './copy';
import { count, inr } from './drFormat';

/**
 * The day's money out inside the extra fuel cost card, in the same tiles as
 * its parts: label, amount, then the lines that explain the amount.
 */
export default function MoneyOutBlock({ money }) {
  const { t } = useCopy(DIGEST_COPY);
  if (!money) return null;
  const tiles = [
    {
      key: 'diesel',
      label: t('dieselBills'),
      value: inr(money.dieselBillInr),
      lines: [
        money.dieselBillLitres != null ? t('dieselL', { l: count(money.dieselBillLitres) }) : null,
        money.dieselSensorLitres != null
          ? t('sensorL', { l: count(money.dieselSensorLitres) })
          : null,
      ],
    },
    {
      key: 'tolls',
      label: t('tolls'),
      value: inr(money.tollInr),
      missing: money.tollCount === 0 ? t('noTollCrossings') : null,
      lines: [
        money.tollCount > 0
          ? t('tollCount', { n: count(money.tollCount), u: count(money.tollUnknownCount ?? 0) })
          : money.tollCount === 0 && money.tollInr != null
            ? t('noTollCrossings')
            : null,
      ],
    },
    {
      key: 'expenses',
      label: t('expensesPending'),
      value: count(money.expensePendingCount),
      lines: [money.advanceCount > 0 ? t('advances', { n: count(money.advanceCount) }) : null],
    },
  ];

  return (
    <div className="dr-money">
      <h3>{t('spentTitle')}</h3>
      <div className="dr-money-grid">
        {tiles.map((tile) => {
          const body = (
            <>
              <span className="dr-tile-label">{tile.label}</span>
              {tile.value === '—' ? (
                <span className="dr-tile-missing">{tile.missing || t('notCounted')}</span>
              ) : (
                <strong className="dr-tile-value">{tile.value}</strong>
              )}
              {tile.lines.filter(Boolean).map((line) => (
                <span key={line} className="dr-small">
                  {line}
                </span>
              ))}
            </>
          );
          return tile.key === 'expenses' ? (
            <Link key={tile.key} to="/approvals?type=expenses" className="dr-tile dr-tile-link">
              {body}
              <span className="dr-go dr-go--tile" aria-hidden="true">
                <ArrowUpRight size={14} strokeWidth={2.25} />
              </span>
            </Link>
          ) : (
            <div key={tile.key} className="dr-tile">
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}

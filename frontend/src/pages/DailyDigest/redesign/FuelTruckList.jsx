import useCopy from '../../../i18n/useCopy';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../../components/ui/table';
import DigestLink from '../DigestLink';
import DIGEST_COPY from './copy';
import { decimal, inr, minutes } from './drFormat';
import { spacedPlate } from './truckFilterModel';

/** Extra diesel is a question for the truck's mileage, not for its parked fuel drops. */
function truckLink(key, reg) {
  const plate = encodeURIComponent(reg);
  return key === 'fuelOverModel'
    ? `/intelligence?tab=mileage&vehicle=${plate}`
    : `/idling?vehicle=${plate}`;
}

/** What was seen of one truck; the week is what put it on the list. */
function truckDetail(truck, t) {
  if (truck.excessL != null) {
    if (truck.week?.overPct != null && truck.week.usualMaxPct != null) {
      return t('overWeek', {
        x: decimal(truck.excessL),
        p: decimal(truck.week.overPct),
        m: decimal(truck.week.usualMaxPct),
      });
    }
    return truck.normalL > 0
      ? t('overNormal', { x: decimal(truck.excessL), n: decimal(truck.normalL) })
      : t('overOnly', { x: decimal(truck.excessL) });
  }
  return truck.durationMin != null ? t('idleFor', { d: minutes(truck.durationMin) }) : '';
}

/** The trucks behind one part of the extra diesel cost. */
export default function FuelTruckList({ part, day, title }) {
  const { t } = useCopy(DIGEST_COPY);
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
                <span className="dr-where">{truckDetail(truck, t)}</span>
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

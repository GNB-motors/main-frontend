import useCopy from '../../../i18n/useCopy';
import DigestLink from '../DigestLink';
import DIGEST_COPY from './copy';
import { decimal, inr } from './drFormat';
import { keyOnSplit, keyOnTitle, notMeasuredLines, shortStopsLine } from './fuelCostText';
import { keepPicked, spacedPlate } from './truckFilterModel';

/**
 * Under the idling cost: the time that is not in it, and why. Key-on time of
 * trucks whose box does not say if the engine runs stands apart with its own
 * truck list, and trucks that cannot be measured are named with the reason.
 */
export default function IdleCoverageNotes({ part, picked, day }) {
  const { t } = useCopy(DIGEST_COPY);
  const say = (line) => (line ? t(line[0], line[1]) : null);
  const short = say(shortStopsLine(part, t));
  const keyOn = say(keyOnTitle(part));
  const keyOnTrucks = keepPicked(
    part.keyOn?.trucks || [],
    picked,
    (truck) => truck.registrationNumber,
  );
  const more = !picked.length && part.keyOn?.truckCount > keyOnTrucks.length;
  const missing = notMeasuredLines(part.measured, t);

  return (
    <div className="dr-small dr-fuel-coverage">
      {part.unpricedHours > 0 ? (
        <p>{t('idleUnpriced', { h: decimal(part.unpricedHours) })}</p>
      ) : null}
      {short ? <p>{short}</p> : null}
      {keyOn ? (
        <details className="dr-fuel-explanation">
          <summary>{keyOn}</summary>
          <p>{t('keyOnWhy')}</p>
          {keyOnTrucks.length ? (
            <ul className="dr-list">
              {keyOnTrucks.map((truck) => (
                <li key={truck.registrationNumber}>
                  <DigestLink
                    to={`/idling?vehicle=${encodeURIComponent(truck.registrationNumber)}`}
                    day={day}
                    className="dr-plate"
                  >
                    {spacedPlate(truck.registrationNumber)}
                  </DigestLink>
                  <span className="dr-small">
                    {say(keyOnSplit(truck, part.idleThresholdMin)) || `${decimal(truck.hours)} h`}
                  </span>
                  <strong>
                    {truck.rupees == null
                      ? t('costUnknown')
                      : t('keyOnUpTo', { cost: inr(truck.rupees) })}
                  </strong>
                </li>
              ))}
            </ul>
          ) : null}
          {more ? (
            <DigestLink to="/idling" day={day} className="dr-link">
              {t('keyOnAll', { n: part.keyOn.truckCount })}
            </DigestLink>
          ) : null}
        </details>
      ) : null}
      {part.unverifiedHours > 0 ? (
        <p>{t('idleUnverified', { h: decimal(part.unverifiedHours) })}</p>
      ) : null}
      {missing?.title ? (
        <details className="dr-fuel-explanation">
          <summary>{say(missing.title)}</summary>
          {missing.lines.map(([key, vars]) => (
            <p key={key}>{t(key, vars)}</p>
          ))}
        </details>
      ) : (
        missing?.lines.map(([key, vars]) => <p key={key}>{t(key, vars)}</p>)
      )}
    </div>
  );
}

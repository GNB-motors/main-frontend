import useCopy from '../../../i18n/useCopy';
import DigestLink from '../DigestLink';
import DIGEST_COPY from './copy';
import { decimal, inr } from './drFormat';
import { keyOnSplit, keyOnTitle, notMeasuredLines, shortStopsLine } from './fuelCostText';
import { keepPicked, spacedPlate } from './truckFilterModel';
import CoverageDetails from '../../../components/CoverageDetails.jsx';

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
  const unmeasured = part.measured?.trucks - part.measured?.engineTrucks;
  const measurementWarning =
    unmeasured > 0 ? t('idleNotMeasured', { n: unmeasured, total: part.measured.trucks }) : null;
  const warnings = [
    part.unpricedHours > 0 ? t('idleUnpriced', { h: decimal(part.unpricedHours) }) : null,
    measurementWarning,
  ].filter(Boolean);
  if (!short && !keyOn && !part.unverifiedHours && !warnings.length && !missing?.lines.length)
    return null;

  return (
    <CoverageDetails
      className="dr-fuel-coverage"
      label={warnings.length ? null : t('coverageTitle')}
      warning={warnings.join(' · ')}
      showLabel={t('coverageShow')}
      hideLabel={t('hideAll')}
    >
      {part.unpricedHours > 0 ? (
        <section className="coverage-details-row">
          <h4>{t('coveragePrice')}</h4>
          <div>
            <p>{t('idleUnpriced', { h: decimal(part.unpricedHours) })}</p>
          </div>
        </section>
      ) : null}
      {short ? (
        <section className="coverage-details-row">
          <h4>{t('coverageShort')}</h4>
          <div>
            <p>{short}</p>
          </div>
        </section>
      ) : null}
      {keyOn ? (
        <section className="coverage-details-row">
          <h4>{t('coverageKeyOn')}</h4>
          <div>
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
                        {say(keyOnSplit(truck, part.idleThresholdMin)) ||
                          `${decimal(truck.hours)} h`}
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
          </div>
        </section>
      ) : null}
      {part.unverifiedHours > 0 ? (
        <section className="coverage-details-row">
          <h4>{t('coverageUnverified')}</h4>
          <div>
            <p>{t('idleUnverified', { h: decimal(part.unverifiedHours) })}</p>
          </div>
        </section>
      ) : null}
      {missing?.lines.length ? (
        <section className="coverage-details-row">
          <h4>{t('coverageMeasurement')}</h4>
          <div>
            {missing?.lines.map(([key, vars]) => (
              <p key={key}>{t(key, vars)}</p>
            ))}
          </div>
        </section>
      ) : null}
    </CoverageDetails>
  );
}

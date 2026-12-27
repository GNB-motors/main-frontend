import '../Vehicle360/panels/overview/referenceOverview.css';
import './intelFuelReference.css';
import Link from '@/components/redesign/FleetLink';
import { useApi } from '@/hooks/useApi';
import ToneBadge from '@/components/redesign/ToneBadge';
import IntelCard from './IntelCard';
import IntelligenceDataState from './IntelligenceDataState';
import IntelligenceService from './IntelligenceService';
import { formatKm, formatL, formatPct } from '@/utils/redesign/format';
import { trackLink } from '@/utils/redesign/links';
import { emptyMileageText, mileageDefModel, truckCount } from './mileageDefModel';

const DEF_TIP =
  'BS-VI trucks use about 3–6 litres of DEF per 100 litres of diesel. Much lower can mean DEF isn’t being dosed; much higher can mean a leak or wrong reading.';

const kmPerL = (value) =>
  value === null || value === undefined || Number.isNaN(Number(value))
    ? '—'
    : `${Number(value).toFixed(1)} km/L`;

function KmplTable({ rows, from, to }) {
  if (!rows.length) {
    return <p className="intel-card-empty">No truck had enough fuel data.</p>;
  }
  const showUsual = rows.some((item) => item.usualKmPerL != null);
  return (
    <div className="intel-table-wrap intel-table-wrap--flush">
      <table className="intel-table">
        <thead>
          <tr>
            <th scope="col">Truck</th>
            <th scope="col" className="intel-num">
              km/L
            </th>
            {showUsual ? (
              <th scope="col" className="intel-num">
                Usual
              </th>
            ) : null}
            <th scope="col" className="intel-num">
              Distance
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr key={item.registrationNumber} className="intel-row">
              <td className="font-semibold">
                <Link
                  to={trackLink({ reg: item.registrationNumber, from, to })}
                  className="intel-row-link"
                  aria-label={`Open tracking for ${item.registrationNumber}`}
                >
                  {item.registrationNumber}
                </Link>
              </td>
              <td className="intel-num font-semibold">
                {kmPerL(item.kmPerL)}
                {item.source === 'FULL_TANK' ? (
                  <small className="block">Full-tank cycle</small>
                ) : null}
              </td>
              {showUsual ? (
                <td className="intel-num intel-when">
                  {item.usualKmPerL != null ? `usual ${kmPerL(item.usualKmPerL)}` : '—'}
                </td>
              ) : null}
              <td className="intel-num intel-when">{item.km != null ? formatKm(item.km) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One line on how much of the fleet the figures cover. */
function DefCoverage({ model, cyclesFailed }) {
  return (
    <small>
      From each truck’s own odometer and fuel report, as on the Mileage page.
      {model.defNotSent
        ? ` ${truckCount(model.defNotSent)} burned diesel but sent no DEF reading, so their DEF use is not judged.`
        : null}
      {cyclesFailed ? ' The full-tank cycles could not be loaded.' : null}
    </small>
  );
}

/**
 * MileageDefTab — the trucks that get the most out of a litre, and the ones
 * that do not, plus the DEF use that sits outside the normal band.
 *
 * It is a shortcut view of the Mileage page (the same per-truck figures),
 * limited to the period the owner picked, and it links into the full page.
 */
export default function MileageDefTab({ from, to, vehicle = '' }) {
  const { data, loading, error, refetch } = useApi(
    (signal) => IntelligenceService.getMileage({ from, to, vehicle, signal }),
    [from, to, vehicle],
  );

  const model = mileageDefModel(data);
  const { measured, best, worst, defOutliers } = model;
  const empty = !measured.length && !model.defJudged;

  const mileageParams = new URLSearchParams({
    tab: 'mileage',
    view: 'vehicles',
    ...(from && { from }),
    ...(to && { to }),
    ...(vehicle && { search: vehicle }),
  });
  const openMileage = (
    <Link to={`/mileage?${mileageParams}`} className="intel-link">
      Open Mileage
    </Link>
  );

  return (
    <div className="intel-mileage-reference flex flex-col gap-5">
      <IntelligenceDataState
        loading={loading}
        loadingVariant="cards"
        loadingCount={2}
        error={error}
        isEmpty={empty}
        emptyMessage={emptyMileageText(model)}
        what="The mileage of this period"
        onRetry={refetch}
      >
        <section className="intel-fuel-briefing" aria-label="Mileage and DEF briefing">
          <div className="intel-fuel-brief-copy">
            <span>✧ Period read</span>
            <p>
              {measured.length} of {truckCount(model.trucks)} have a km/L for this period.{' '}
              {model.defJudged
                ? `DEF use is outside the normal band on ${defOutliers.length} of the ${truckCount(model.defJudged)} that report it.`
                : 'No truck has enough DEF data to compare.'}
            </p>
            <DefCoverage model={model} cyclesFailed={data?.cyclesFailed} />
          </div>
          <div className="intel-fuel-brief-kpis">
            {[
              ['Measured trucks', measured.length, `of ${truckCount(model.trucks)}`],
              ['Highest economy', kmPerL(best[0]?.kmPerL), best[0]?.registrationNumber],
              ['Lowest economy', kmPerL(worst[0]?.kmPerL), worst[0]?.registrationNumber],
              [
                'DEF outliers',
                model.defJudged ? defOutliers.length : '—',
                model.defJudged ? `of ${model.defJudged} judged` : 'No truck judged',
              ],
            ].map(([label, value, note]) => (
              <div className="intel-mileage-kpi" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{note || 'No km/L yet'}</small>
              </div>
            ))}
          </div>
        </section>
        <div className="intel-two-col">
          <IntelCard title="Best km/L" flush action={openMileage}>
            <KmplTable rows={best} from={from} to={to} />
          </IntelCard>
          <IntelCard title="Lowest km/L" flush>
            <KmplTable rows={worst} from={from} to={to} />
          </IntelCard>
        </div>

        <IntelCard
          title="DEF use outside the normal band"
          count={defOutliers.length || null}
          info={{ text: DEF_TIP }}
          flush
          className="mt-4"
        >
          {defOutliers.length ? (
            <div className="intel-table-wrap intel-table-wrap--flush">
              <table className="intel-table">
                <thead>
                  <tr>
                    <th scope="col">Truck</th>
                    <th scope="col">DEF use</th>
                    <th scope="col">Normal band</th>
                    <th scope="col" className="intel-num">
                      Distance
                    </th>
                    <th scope="col">Why it stands out</th>
                  </tr>
                </thead>
                <tbody>
                  {defOutliers.map((item) => (
                    <tr key={item.registrationNumber} className="intel-row">
                      <td className="font-semibold">
                        <Link
                          to={trackLink({ reg: item.registrationNumber, from, to })}
                          className="intel-row-link"
                          aria-label={`Open tracking for ${item.registrationNumber}`}
                        >
                          {item.registrationNumber}
                        </Link>
                      </td>
                      <td>
                        <ToneBadge tone="watch">{`${formatPct(item.defPct)} of diesel`}</ToneBadge>
                      </td>
                      <td className="intel-when">
                        {`normal ${formatPct(item.defBand.min)}–${formatPct(item.defBand.max)}`}
                      </td>
                      <td className="intel-num intel-when">
                        {item.km != null ? formatKm(item.km) : '—'}
                      </td>
                      <td>
                        <span className="intel-cell-wrap">
                          {item.finding}
                          <small className="block">
                            {formatL(item.defL)} DEF for {formatL(item.defFuelL)} diesel
                          </small>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="intel-card-empty">
              {model.defJudged
                ? `No truck that reports DEF was outside the normal band (${model.defJudged} judged).`
                : 'No truck has enough DEF data to compare for these dates.'}
            </p>
          )}
        </IntelCard>
      </IntelligenceDataState>
      {!loading && !error && empty ? <div className="self-center">{openMileage}</div> : null}
    </div>
  );
}

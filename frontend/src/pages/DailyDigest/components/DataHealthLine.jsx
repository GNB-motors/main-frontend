import InfoTip from '../../../components/redesign/InfoTip';
import sectionCopy from '../sectionCopy';
import { sectionState } from '../ownerReportModel';

const num = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
const fmt = (v) => v.toLocaleString('en-IN');

/**
 * The tiles, in reading order. A count that was not measured is left out
 * (the full numbers are behind the ⓘ and on the live map), never shown as 0.
 */
function healthTiles(n = {}) {
  const trucks = num(n.trucks);
  const noData = num(n.trucksNoData);
  const dark = num(n.trucksDark);
  const feeds = num(n.vendorFeeds);
  const failing = num(n.vendorFeedsFailing);
  const navKm = num(n.kmWithAppNavigation);
  return [
    trucks != null && { key: 'trucks', value: fmt(trucks), label: 'Trucks' },
    noData != null && { key: 'noData', value: fmt(noData), label: 'No data', bad: noData > 0 },
    dark != null && { key: 'dark', value: fmt(dark), label: 'Dark', bad: dark > 0 },
    failing != null && {
      key: 'feeds',
      value: feeds != null ? `${fmt(failing)} of ${fmt(feeds)}` : fmt(failing),
      label: 'Vendor feeds failing',
      bad: failing > 0,
    },
    navKm != null && { key: 'navKm', value: `${fmt(navKm)} km`, label: 'With app navigation' },
  ].filter(Boolean);
}

/**
 * The Data health section as a row of small tiles at the top of "Trucks
 * needing attention", which lists the trucks and feeds those counts are about.
 */
export default function DataHealthLine({ section }) {
  if (!section) return null;
  const state = sectionState(section);
  if (state === 'empty') return null;
  const tiles = state === 'error' ? [] : healthTiles(section.numbers);
  if (state !== 'error' && !tiles.length) return null;
  return (
    <section className="db-health" aria-label="Data health">
      <p className="db-health-title">
        Data health
        <InfoTip
          text={sectionCopy.about(section)}
          basis={sectionCopy.updated(section)}
          label="About Data health"
        />
      </p>
      {state === 'error' ? (
        <p className="db-health-error">Couldn&apos;t load</p>
      ) : (
        <dl className="db-health-tiles">
          {tiles.map((tile) => (
            <div key={tile.key} className={tile.bad ? 'is-bad' : undefined}>
              <dt>{tile.label}</dt>
              <dd>{tile.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

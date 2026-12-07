import InfoTip from '../../../components/redesign/InfoTip';
import sectionCopy from '../sectionCopy';
import { DASH, numberPairs, sectionState } from '../ownerReportModel';

/** Counts that mean something is wrong once they are above zero. */
const BAD_WHEN_ANY = new Set(['trucksNoData', 'trucksDark', 'vendorFeedsFailing']);

/**
 * The Data health section's counts as one line at the top of "Trucks needing
 * attention", which already lists the trucks and feeds those counts are about.
 */
export default function DataHealthLine({ section }) {
  if (!section) return null;
  const state = sectionState(section);
  if (state === 'empty') return null;
  const pairs = numberPairs(section.numbers);
  return (
    <p className="db-health" aria-label="Data health">
      <span className="db-health-title">
        Data health
        <InfoTip
          text={sectionCopy.about(section)}
          basis={sectionCopy.updated(section)}
          label="About Data health"
        />
      </span>
      {state === 'error' ? (
        <span className="is-unknown">Couldn&apos;t load</span>
      ) : (
        pairs.map((pair) => (
          <span
            key={pair.key}
            className={
              pair.unknown
                ? 'is-unknown'
                : BAD_WHEN_ANY.has(pair.key) && Number(section.numbers[pair.key]) > 0
                  ? 'is-bad'
                  : undefined
            }
          >
            {pair.label} <strong>{pair.unknown ? DASH : pair.value}</strong>
          </span>
        ))
      )}
    </p>
  );
}

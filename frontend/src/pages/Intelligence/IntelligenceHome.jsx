/**
 * What we know — the catalog of every feature we built, and the data each one
 * has for this owner.
 *
 * The home endpoint lists every feature of the platform, grouped by the
 * question it answers, with the rows behind it. A feature with thin data is
 * never hidden: its card says why (the coverage sentence) instead of
 * disappearing. A number that could not be counted is unknown, not zero — it
 * reads as an em dash and explains itself on hover.
 */
import IntelHomeCard from './IntelHomeCard';
import './intelligenceHome.css';

/** The question a group answers. The API names it two ways. */
const questionOf = (group) => group?.ownerQuestion || group?.question || '';

/**
 * The section itself. It draws nothing when the home endpoint is not
 * deployed or answered with nothing — the page below it stays as it was.
 */
export default function IntelligenceHome({ home }) {
  const groups = (Array.isArray(home?.groups) ? home.groups : []).filter(
    (group) => Array.isArray(group?.features) && group.features.length > 0,
  );
  if (!groups.length) return null;

  return (
    <section className="intel-home" aria-labelledby="intel-home-title">
      <header className="intel-home-head">
        <h2 id="intel-home-title" className="intel-home-title">
          What we know
        </h2>
        <p className="intel-home-subtitle">
          Every feature we build for your fleet, and how much data it has for you.
        </p>
      </header>
      {groups.map((group) => (
        <div className="intel-home-group" key={questionOf(group) || group.id}>
          <h3 className="intel-home-group-title">{questionOf(group)}</h3>
          <div className="intel-home-grid">
            {group.features.map((feature) => (
              <IntelHomeCard key={feature?.id || feature?.name} feature={feature} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

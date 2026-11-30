import { tripOpsOn } from '../shared/tripOpsAccess';
import OpsSectionHead from '../shared/OpsSectionHead';
import OpsTabs from '../shared/OpsTabs';
import useUrlTab from '../shared/useUrlTab';
import RateCardsTab from './RateCardsTab';
import DocumentPacksTab from './DocumentPacksTab';
import TagsTab from './TagsTab';
import { visibleTabs } from './setupModel';
import '../shared/tripOps.css';
import './tripOpsSetup.css';

/**
 * Trip Operations › Setup (handoff doc §3.6): rate cards, document packs and
 * tags. Tags have no sidebar item of their own (decision A10). Every tab shows
 * to anyone with trip access (shared/tripOpsAccess.js).
 */
export default function TripOpsSetupPage() {
  const tabs = visibleTabs(tripOpsOn);
  const [active, setActive] = useUrlTab(tabs.map((t) => t.id));
  return (
    <div className="tops-page">
      <OpsSectionHead
        title="Setup"
        subtitle="Rate cards, the papers each kind of load needs, and the tags your forms use."
      />
      <OpsTabs tabs={tabs} active={active} onChange={setActive} label="Setup sections" />
      {active === 'rates' ? <RateCardsTab /> : null}
      {active === 'packs' ? <DocumentPacksTab /> : null}
      {active === 'tags' ? <TagsTab /> : null}
    </div>
  );
}

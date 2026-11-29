import { useFeatureFlags } from '../../../contexts/FeatureFlagsContext';
import OpsSectionHead from '../shared/OpsSectionHead';
import OpsTabs from '../shared/OpsTabs';
import OpsEmpty from '../shared/OpsEmpty';
import useUrlTab from '../shared/useUrlTab';
import RateCardsTab from './RateCardsTab';
import DocumentPacksTab from './DocumentPacksTab';
import TagsTab from './TagsTab';
import { visibleTabs } from './setupModel';
import '../shared/tripOps.css';
import './tripOpsSetup.css';

/**
 * Trip Operations › Setup (handoff doc §3.6): rate cards, document packs and
 * tags. Tags have no sidebar item of their own (decision A10); each tab shows
 * only when a feature that uses it is switched on.
 */
export default function TripOpsSetupPage() {
  const { isEnabled } = useFeatureFlags();
  const tabs = visibleTabs(isEnabled);
  const [active, setActive] = useUrlTab(tabs.map((t) => t.id));
  return (
    <div className="tops-page">
      <OpsSectionHead
        title="Setup"
        subtitle="Rate cards, the papers each kind of load needs, and the tags your forms use."
      />
      {tabs.length ? (
        <>
          <OpsTabs tabs={tabs} active={active} onChange={setActive} label="Setup sections" />
          {active === 'rates' ? <RateCardsTab /> : null}
          {active === 'packs' ? <DocumentPacksTab /> : null}
          {active === 'tags' ? <TagsTab /> : null}
        </>
      ) : (
        <OpsEmpty title="Nothing to set up yet">
          Trip loads, trip costs or vehicle downtime must be switched on for your organisation.
        </OpsEmpty>
      )}
    </div>
  );
}

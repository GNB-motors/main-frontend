import { useSearchParams } from 'react-router-dom';
import PageShell from '../../components/ui/DesignPage';
import PanelErrorBoundary from '../../components/cluster/PanelErrorBoundary';
import { useApi } from '../../hooks/useApi';
import { useActiveBranch } from '../../contexts/BranchContext';
import OpsTabs from '../TripOps/shared/OpsTabs';
import FairDnaList from './FairDnaList';
import FairDnaPanel from './FairDnaPanel';
import VehicleScores from './VehicleScores';
import { DrivingDnaService } from './DrivingDnaService';
import '../../components/learning/reviewSurfaces.css';

export default function DrivingDnaPage() {
  const [params, setParams] = useSearchParams();
  const { activeBranch } = useActiveBranch();
  const view = params.get('view') === 'vehicle-scores' ? 'vehicle-scores' : 'fair';
  const kind = params.get('kind') === 'vehicle' ? 'vehicle' : 'driver';
  const subject = params.get('subject') || '';
  const days = ['7', '30', '90'].includes(params.get('days')) ? params.get('days') : '30';
  const change = (patch) =>
    setParams((old) => {
      const next = new URLSearchParams(old);
      Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
      return next;
    });
  // The roster only names the open subject; the list carries its own names.
  const options = useApi(
    (signal) => DrivingDnaService.getSubjects(kind, signal),
    [kind, activeBranch?._id],
    {
      enabled: view === 'fair' && Boolean(subject),
      scopeKey: `${kind}:${activeBranch?._id || 'all'}`,
    },
  );
  const selected = options.data?.find((row) => row.id === subject);
  const plural = kind === 'driver' ? 'drivers' : 'trucks';
  return (
    <div className="cluster-page ir-surface">
      <PageShell
        title="Driving DNA"
        subtitle="Compare like-for-like driving on the same roads, with the evidence behind each result."
      >
        <div className="ir-stack">
          <OpsTabs
            label="Driving DNA views"
            tabs={[
              { id: 'fair', label: 'Fair comparison' },
              { id: 'vehicle-scores', label: 'Vehicle scores' },
            ]}
            active={view}
            onChange={(v) => change({ view: v })}
          />
          {view === 'vehicle-scores' ? (
            <VehicleScores embedded />
          ) : (
            <>
              <div className="ir-toolbar">
                <label>
                  Compare
                  <select
                    value={kind}
                    onChange={(e) => change({ kind: e.target.value, subject: null })}
                  >
                    <option value="driver">Drivers</option>
                    <option value="vehicle">Trucks</option>
                  </select>
                </label>
                <label>
                  Period
                  <select value={days} onChange={(e) => change({ days: e.target.value })}>
                    {['7', '30', '90'].map((d) => (
                      <option key={d} value={d}>
                        Last {d} days
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {subject ? (
                <>
                  <button
                    type="button"
                    className="ir-link ir-back"
                    onClick={() => change({ subject: null })}
                  >
                    ← All {plural}
                  </button>
                  <PanelErrorBoundary key={`${kind}:${subject}`} name="fair-driving-dna">
                    <FairDnaPanel
                      kind={kind}
                      subjectId={subject}
                      label={selected?.name}
                      days={Number(days)}
                    />
                  </PanelErrorBoundary>
                </>
              ) : (
                <PanelErrorBoundary key={`list:${kind}`} name="fair-driving-dna-list">
                  <FairDnaList
                    kind={kind}
                    days={Number(days)}
                    onOpen={(id) => change({ subject: id })}
                  />
                </PanelErrorBoundary>
              )}
            </>
          )}
        </div>
      </PageShell>
    </div>
  );
}

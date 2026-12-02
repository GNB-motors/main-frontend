import { useSearchParams } from 'react-router-dom';
import PageShell from '../../components/ui/DesignPage';
import EmptyState from '../../components/cluster/EmptyState';
import PanelErrorBoundary from '../../components/cluster/PanelErrorBoundary';
import SearchableSelect from '../../components/SearchableDropdown/SearchableSelect';
import { useApi } from '../../hooks/useApi';
import { useActiveBranch } from '../../contexts/BranchContext';
import OpsTabs from '../TripOps/shared/OpsTabs';
import OpsError from '../TripOps/shared/OpsError';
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
  const options = useApi(
    (signal) => DrivingDnaService.getSubjects(kind, signal),
    [kind, activeBranch?._id],
    {
      enabled: view === 'fair',
      scopeKey: `${kind}:${activeBranch?._id || 'all'}`,
    },
  );
  const selected = options.data?.find((row) => row.id === subject);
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
                    <option value="driver">Driver</option>
                    <option value="vehicle">Truck</option>
                  </select>
                </label>
                <label>
                  Choose {kind === 'driver' ? 'driver' : 'truck'}
                  <SearchableSelect
                    value={subject}
                    aria-label={`Choose ${kind === 'driver' ? 'driver' : 'truck'}`}
                    placeholder={options.loading ? 'Loading…' : 'Choose one'}
                    onValueChange={(id) => change({ subject: id })}
                  >
                    <option value="">Choose one</option>
                    {(options.data || []).map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name}
                      </option>
                    ))}
                  </SearchableSelect>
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
              {options.error ? <OpsError error={options.error} onRetry={options.refetch} /> : null}
              {subject ? (
                <PanelErrorBoundary key={`${kind}:${subject}`} name="fair-driving-dna">
                  <FairDnaPanel
                    kind={kind}
                    subjectId={subject}
                    label={selected?.name}
                    days={Number(days)}
                  />
                </PanelErrorBoundary>
              ) : (
                <EmptyState
                  variant="page"
                  title="Choose a driver or truck to compare"
                  hint="We compare with other drivers or trucks on matching roads, traffic, loads, slopes and vehicle models. Your chosen subject is left out of its own baseline."
                />
              )}
            </>
          )}
        </div>
      </PageShell>
    </div>
  );
}

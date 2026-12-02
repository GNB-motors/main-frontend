import { useState } from 'react';
import { useApi } from '../../../hooks/useApi';
import { getUserRole } from '../../../utils/session';
import DataTable from '../../../components/ui/DataTable';
import PanelErrorBoundary from '../../../components/cluster/PanelErrorBoundary';
import TripOpsService from '../../../services/TripOpsService';
import { DrivingDnaService } from '../../DrivingDna/DrivingDnaService';
import { measured, numberText } from '../../DrivingDna/fairDnaModel';
import { useOpsMutation } from '../shared/useOpsMutation';
import OpsCard from '../shared/OpsCard';
import OpsError from '../shared/OpsError';
import OpsEmpty from '../shared/OpsEmpty';
import OpsSkeleton from '../shared/OpsSkeleton';
import { ago, dayTime, words } from '../shared/opsFormat';
import '../../../components/learning/reviewSurfaces.css';

const VERDICTS = [
  ['UNKNOWN', 'Not enough evidence'],
  ['DRIVER', 'Current driver'],
  ['PREVIOUS_DRIVER', 'Previous driver'],
  ['TERRAIN', 'Road or terrain'],
  ['WEAR', 'Normal wear'],
  ['MAINTENANCE', 'Maintenance lapse'],
];
const percent = (n) => (measured(n) ? `${numberText(n * 100)}%` : '—');

function VerdictForm({ episodeId, component, drivers, onSaved }) {
  const [verdict, setVerdict] = useState('UNKNOWN');
  const [driverId, setDriverId] = useState('');
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(null);
  const write = useOpsMutation(TripOpsService.saveBreakdownVerdict, {
    scopeOf: (payload) => JSON.stringify(payload),
  });
  const needsDriver = ['DRIVER', 'PREVIOUS_DRIVER'].includes(verdict);
  const submit = async (event) => {
    event.preventDefault();
    try {
      const result = await write.mutate({
        id: episodeId,
        component,
        verdict,
        driverId: needsDriver ? driverId : null,
        note: note.trim(),
      });
      if (result !== undefined) {
        setSaved(result.verdict);
        onSaved();
      }
    } catch {
      /* Keep the owner's answer and show the error beside it. */
    }
  };
  return (
    <form className="ir-stack" onSubmit={submit}>
      <div className="ir-card-heading">
        <h3>Your verdict</h3>
        <span className="ir-caption">
          Owner’s assessment · recorded separately from the evidence
        </span>
      </div>
      <div className="ir-toolbar">
        <label>
          What contributed?
          <select
            value={verdict}
            disabled={write.loading}
            onChange={(e) => {
              setVerdict(e.target.value);
              setSaved(null);
            }}
          >
            {VERDICTS.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {needsDriver ? (
          <label>
            Driver
            <select
              aria-label="Driver for verdict"
              value={driverId}
              required
              disabled={write.loading}
              onChange={(e) => {
                setDriverId(e.target.value);
                setSaved(null);
              }}
            >
              <option value="">Choose a driver</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <label className="ir-stack">
        Why do you think so? <span className="ir-caption">Optional · keep it factual</span>
        <textarea
          aria-label="Why do you think so?"
          className="tops-input"
          value={note}
          maxLength={1000}
          rows={3}
          disabled={write.loading}
          onChange={(e) => {
            setNote(e.target.value);
            setSaved(null);
          }}
        />
      </label>
      {write.error ? <OpsError title="Could not save your verdict" error={write.error} /> : null}
      {saved ? (
        <p className="ir-note" role="status">
          Verdict saved:{' '}
          {VERDICTS.find(([key]) => key === saved.verdict)?.[1] || words(saved.verdict)}
          {saved.at ? ` · ${dayTime(saved.at)}` : ''}.
        </p>
      ) : null}
      <div>
        <button
          type="submit"
          className="ir-button ir-button--primary"
          disabled={write.loading || (needsDriver && !driverId)}
        >
          {write.loading ? 'Saving…' : 'Save verdict'}
        </button>
      </div>
    </form>
  );
}

function EvidenceContent({ episodeId }) {
  const [chosen, setChosen] = useState('');
  const read = useApi(
    (signal) => TripOpsService.breakdownEvidence(episodeId, signal),
    [episodeId],
    { scopeKey: episodeId },
  );
  const people = useApi((signal) => DrivingDnaService.getSubjects('driver', signal), [], {
    cacheKey: 'breakdown-driver-directory',
    cacheMs: 300000,
    dedupeKey: 'breakdown-driver-directory',
  });
  const card = read.data;
  const components = Array.isArray(card?.components) ? card.components : [];
  const component = components.find((part) => part.component === chosen) || components[0];
  const driverName = (id) =>
    people.data?.find((d) => d.id === id)?.name ||
    (id === 'UNASSIGNED'
      ? 'No driver assigned'
      : `Driver name unavailable (${String(id).slice(-4)})`);
  return (
    <OpsCard
      title="What the records show"
      subtitle={card?.asOf ? `Read ${ago(card.asOf)}` : null}
      className="ir-surface"
    >
      {read.loading && !card ? (
        <OpsSkeleton rows={6} />
      ) : read.error && !card ? (
        <OpsError error={read.error} onRetry={read.refetch} />
      ) : !component ? (
        <OpsEmpty title="No component evidence recorded">
          Part-specific records are needed before a breakdown can be assessed.
        </OpsEmpty>
      ) : (
        <div className="ir-stack">
          {read.error ? <OpsError error={read.error} onRetry={read.refetch} /> : null}
          <p className="ir-note">
            These records help you assess the breakdown. They do not prove that a driver caused it.
            Missing measurements stay unknown.
          </p>
          <div className="ir-toolbar">
            <label>
              Part
              <select value={component.component} onChange={(e) => setChosen(e.target.value)}>
                {components.map((c) => (
                  <option key={c.component} value={c.component}>
                    {c.label || words(c.component)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="ir-caption">
            {component.window?.from
              ? `${dayTime(component.window.from)} – ${dayTime(component.window.to)}`
              : component.windowReason || 'Part’s history window is not recorded'}{' '}
            · {numberText(component.km?.total)} km recorded
          </p>
          <DataTable
            columns={[
              { key: 'driver', label: 'Driver', render: (r) => driverName(r.driver) },
              { key: 'km', label: 'Recorded km', align: 'right', render: (r) => numberText(r.km) },
              {
                key: 'share',
                label: 'Driving share',
                align: 'right',
                render: (r) => percent(r.share),
              },
            ]}
            rows={component.km?.drivers || []}
            rowKey={(r) => r.driver}
            emptyTitle="No driver distance recorded"
            emptyHint="Driving shares need trip and assignment history for this part’s window."
          />
          <details open>
            <summary>Driving evidence and same-model peers</summary>
            <div className="ir-table-wrap">
              <table aria-label="Breakdown driving evidence">
                <thead>
                  <tr>
                    <th>Driver / measure</th>
                    <th className="is-num">Measured</th>
                    <th className="is-num">Per 100 km</th>
                    <th className="is-num">Peer median</th>
                  </tr>
                </thead>
                <tbody>
                  {(component.evidence || []).map((e, i) => (
                    <tr key={`${e.driver}:${e.metric}:${i}`}>
                      <td>
                        {driverName(e.driver)}
                        <span className="ir-caption">
                          {words(e.metric)} · {e.unit || 'unit not recorded'}
                        </span>
                        {e.reason ? <span className="ir-caption">{e.reason}</span> : null}
                      </td>
                      <td className="is-num">{numberText(e.value)}</td>
                      <td className="is-num">{numberText(e.per100km)}</td>
                      <td className="is-num">
                        {numberText(e.peerMedian)}
                        <span className="ir-caption">{numberText(e.n)} peers</span>
                      </td>
                    </tr>
                  ))}
                  {!component.evidence?.length ? (
                    <tr>
                      <td colSpan={4}>No driving evidence recorded for this part.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </details>
          <div className="ir-note">
            <strong>Part wear</strong>
            <span>
              {component.wear?.medianKmToFailure != null
                ? `${numberText(component.wear.componentKm)} km on this part · ${numberText(component.wear.medianKmToFailure)} km median to failure from ${numberText(component.wear.n)} repair observations`
                : component.wearReason || 'Part wear has not been measured.'}
            </span>
          </div>
          <div className="ir-note">
            <strong>Maintenance</strong>
            <span>
              {component.maintenanceLapse
                ? component.maintenanceLapse.is
                  ? `${numberText(component.maintenanceLapse.daysOverdue)} days overdue when the truck failed`
                  : 'No maintenance lapse found in the available records'
                : component.maintenanceLapseReason || 'Maintenance status is unknown.'}
            </span>
          </div>
          {Array.isArray(card.shares) && card.shares.length ? (
            <DataTable
              columns={[
                { key: 'driver', label: 'Driver', render: (r) => driverName(r.driver) },
                { key: 'share', label: 'Learned share', render: (r) => percent(r.share) },
                { key: 'kmShare', label: 'Driving share cap', render: (r) => percent(r.kmShare) },
                {
                  key: 'cappedShare',
                  label: 'Capped share',
                  render: (r) => percent(r.cappedShare),
                },
              ]}
              rows={card.shares}
              rowKey={(r) => r.driver}
            />
          ) : (
            <p className="ir-caption">
              {card.sharesReason || 'Responsibility shares are not available yet.'}
            </p>
          )}
          {people.error ? (
            <OpsError
              title="Driver names could not be loaded"
              error={people.error}
              onRetry={people.refetch}
            />
          ) : null}
          {getUserRole() === 'OWNER' ? (
            <VerdictForm
              key={`${episodeId}:${component.component}`}
              episodeId={episodeId}
              component={component.component}
              drivers={people.data || []}
              onSaved={read.refetch}
            />
          ) : (
            <p className="ir-readonly">
              Only the organisation’s owner can record a verdict. You can review the evidence above.
            </p>
          )}
        </div>
      )}
    </OpsCard>
  );
}
export default function BreakdownReview(props) {
  return (
    <PanelErrorBoundary name="breakdown-evidence">
      <EvidenceContent {...props} />
    </PanelErrorBoundary>
  );
}

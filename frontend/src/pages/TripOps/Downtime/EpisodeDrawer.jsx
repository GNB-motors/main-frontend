import { lazy, Suspense, useState } from 'react';
const BreakdownReview = lazy(() => import('./BreakdownReview'));
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useApi } from '../../../hooks/useApi';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsError from '../shared/OpsError';
import OpsPill from '../shared/OpsPill';
import OpsRows from '../shared/OpsRows';
import OpsSkeleton from '../shared/OpsSkeleton';
import { ago, dayTime, hoursText, words } from '../shared/opsFormat';
import {
  causeText,
  hoursDown,
  isOverdue,
  latestPromise,
  earningPerDay,
  lossSoFar,
  promiseSlips,
  stageText,
  waitingFor,
} from './downtimeModel';
import EpisodeStages from './EpisodeStages';
import StageForm from './StageForm';
import PromiseForm from './PromiseForm';
import CauseForm from './CauseForm';
import CloseForm from './CloseForm';
import './downtime.css';

const ACTIONS = [
  { id: 'stage', label: 'Stage' },
  { id: 'promise', label: 'Promise' },
  { id: 'cause', label: 'Cause' },
  { id: 'close', label: 'Close' },
];

function historyText(history) {
  if (!history || history.p50Hours == null) {
    return history?.n ? `Not enough history yet (${history.n} closed repairs)` : null;
  }
  return `${hoursText(history.p50Hours)} usually · ${hoursText(history.p80Hours)} for most (${history.n} repairs)`;
}

/**
 * One episode (GET /downtime/:id): stages, promises and drift, cause, links,
 * and the four things a person does to it. Every write sends the episode's
 * `rev`; when someone else changed it first the drawer reloads and shows
 * their version (the form says so).
 */
export default function EpisodeDrawer({ episodeId, fallback, now, onClose, onChanged }) {
  const [action, setAction] = useState('stage');
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const { data, loading, error, refetch } = useApi(
    (signal) => TripOpsService.downtimeEpisode(episodeId, signal),
    [episodeId],
    { enabled: Boolean(episodeId), scopeKey: `downtime-episode:${episodeId}` },
  );
  const episode = data?.episode || fallback || null;
  const done = () => {
    refetch();
    onChanged?.();
  };

  const closed = Boolean(episode?.endedAt);
  const wait = episode ? waitingFor(episode) : null;
  const promise = episode ? latestPromise(episode) : null;
  const slips = episode ? promiseSlips(episode) : 0;
  const loss = episode ? lossSoFar(episode, now) : null;
  const earning = episode ? earningPerDay(episode) : null;
  const actions = closed ? ACTIONS.filter((a) => a.id === 'cause') : ACTIONS;
  const current = actions.some((a) => a.id === action) ? action : actions[0].id;
  const formKey = episode ? `${episode._id}:${episode.rev ?? 0}` : 'none';

  return (
    <Sheet
      open={Boolean(episodeId)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="w-full !max-w-[min(560px,96vw)] gap-0 p-0">
        <SheetHeader className="px-5 py-4">
          <SheetTitle className="text-[13px] font-semibold">Downtime episode</SheetTitle>
          <button type="button" className="tops-link" aria-label="Close" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </SheetHeader>
        <div className="dtx-drawer-body">
          {!episode && loading ? <OpsSkeleton rows={6} /> : null}
          {!episode && error ? <OpsError error={error} onRetry={refetch} /> : null}
          {episode ? (
            <>
              <div className="dtx-drawer-head">
                <h2>{episode.registrationNumber || 'Truck not named'}</h2>
                <div className="dtx-pills">
                  <OpsPill small>{words(episode.kind) || 'Kind not set'}</OpsPill>
                  {episode.confidence === 'SUSPECTED' ? (
                    <OpsPill tone="warn" small>
                      Suspected — confirm it
                    </OpsPill>
                  ) : null}
                  {isOverdue(episode) ? (
                    <OpsPill tone="bad" small title={episode.overdue?.reason || undefined}>
                      Overdue
                    </OpsPill>
                  ) : null}
                  {closed ? (
                    <OpsPill tone="ok" small>
                      Closed
                    </OpsPill>
                  ) : null}
                </div>
                <p>
                  {[
                    `Down ${hoursText(hoursDown(episode, now))}`,
                    `since ${dayTime(episode.startedAt)}`,
                    closed ? `back ${dayTime(episode.endedAt)}` : null,
                    episode.place?.name || null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              {error ? (
                <OpsError title="Showing the board’s copy" error={error} onRetry={refetch} />
              ) : null}

              <OpsRows
                rows={[
                  { label: 'Stage', value: stageText(episode.currentStage) },
                  wait
                    ? {
                        label: 'Waiting for',
                        value: `${wait.reason || 'Reason not given'}${wait.since ? ` · since ${ago(wait.since)}` : ''}`,
                      }
                    : null,
                  { label: 'Cause', value: causeText(episode), missing: 'Not given yet' },
                  {
                    label: 'Promised ready',
                    value: promise
                      ? `${dayTime(promise.expectedReadyAt)}${slips ? ` · moved ${slips}×` : ''}${promise.promisedBy ? ` · ${promise.promisedBy}` : ''}`
                      : null,
                    missing: 'No promise yet',
                    bad: slips >= 2,
                  },
                  {
                    label: loss?.estimated
                      ? `Loss so far · ${loss.basisText.toLowerCase()}`
                      : 'Loss so far',
                    value: loss && !loss.unknown ? loss.text : null,
                    missing: loss?.why || 'Unknown',
                  },
                  {
                    label: 'Earns per day',
                    value: earning && !earning.unknown ? `${earning.text} · ${earning.note}` : null,
                    missing: earning?.why || 'Unknown',
                  },
                  {
                    label: 'Usual repair time',
                    value: historyText(episode.history),
                    missing: 'No history yet',
                  },
                  isOverdue(episode)
                    ? { label: 'Why overdue', value: episode.overdue?.reason, bad: true }
                    : null,
                  { label: 'Opened by', value: words(episode.openedBy) },
                ].filter(Boolean)}
              />

              <OpsCard title="What happened" count={episode.stages?.length ?? null}>
                <EpisodeStages stages={episode.stages || []} current={episode.currentStage} />
              </OpsCard>

              <OpsCard title={closed ? 'Set the cause' : 'Update'}>
                {actions.length > 1 ? (
                  <div className="tops-segment" role="group" aria-label="What to update">
                    {actions.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        aria-pressed={current === a.id}
                        onClick={() => setAction(a.id)}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                ) : null}
                {current === 'stage' ? (
                  <StageForm key={formKey} episode={episode} onDone={done} />
                ) : null}
                {current === 'promise' ? (
                  <PromiseForm key={formKey} episode={episode} onDone={done} />
                ) : null}
                {current === 'cause' ? (
                  <CauseForm key={formKey} episode={episode} onDone={done} />
                ) : null}
                {current === 'close' ? (
                  <CloseForm key={formKey} episode={episode} onDone={done} />
                ) : null}
              </OpsCard>

              <OpsCard
                title="Breakdown evidence"
                subtitle="Driving, part wear and maintenance records behind this episode."
              >
                <button
                  type="button"
                  className="tops-link"
                  aria-expanded={evidenceOpen}
                  aria-controls="breakdown-evidence-panel"
                  onClick={() => setEvidenceOpen((v) => !v)}
                >
                  {evidenceOpen ? 'Hide evidence' : 'Review breakdown evidence →'}
                </button>
              </OpsCard>
              {evidenceOpen ? (
                <div id="breakdown-evidence-panel">
                  <Suspense fallback={<OpsSkeleton rows={5} />}>
                    <BreakdownReview key={episodeId} episodeId={episodeId} />
                  </Suspense>
                </div>
              ) : null}
              <OpsCard title="Linked">
                <OpsRows
                  rows={[
                    {
                      label: 'Trip it broke on',
                      value: episode.links?.tripKey ? (
                        <Link
                          className="tops-link"
                          to={`/auto-trips?search=${encodeURIComponent(episode.links.tripKey)}`}
                        >
                          Open trip →
                        </Link>
                      ) : null,
                      missing: 'Not linked',
                    },
                    {
                      label: 'SOS / incident',
                      value: episode.links?.incidentId ? (
                        <Link className="tops-link" to="/alert-inbox">
                          Open in Alert Inbox →
                        </Link>
                      ) : null,
                      missing: 'None',
                    },
                    {
                      label: 'Loads held up',
                      value: episode.links?.tripLoadIds?.length
                        ? String(episode.links.tripLoadIds.length)
                        : null,
                      missing: 'None linked',
                    },
                    {
                      label: 'Repair bills',
                      value: episode.links?.expenseIds?.length
                        ? String(episode.links.expenseIds.length)
                        : null,
                      missing: 'None linked',
                    },
                  ]}
                />
              </OpsCard>
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

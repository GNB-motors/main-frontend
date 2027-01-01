import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useOpsMutation } from '../shared/useOpsMutation';
import TripOpsService from '../../../services/TripOpsService';
import OpsCard from '../shared/OpsCard';
import OpsPill from '../shared/OpsPill';
import OpsRows from '../shared/OpsRows';
import { ago, dayTime } from '../shared/opsFormat';
import { opsErrorMessage } from '../shared/opsErrors';
import { nextStep, pullsSwitchedOff, setupState, syncState } from './gstStatus';

const SETTINGS_LINK = '/settings?section=locations';
const SYNC_POLL_MS = 5000;
const FINISHED_STATES = ['OK', 'FAILED', 'AUTH_FAILED'];

/**
 * One branch GST registration (decisions A1, D1): its GSTIN, whether it is set
 * up, how its last pull went, and "Sync now" [49]. The card head toggles the
 * bill list to this branch's GSTIN.
 */
export default function BranchCard({ branch, selected, onSelect, onSynced }) {
  const sync = useOpsMutation((payload, opts) => TripOpsService.syncGstBranch(payload, opts));
  const [pendingPull, setPendingPull] = useState(null);
  const onSyncedRef = useRef(onSynced);
  onSyncedRef.current = onSynced;
  const setup = setupState(branch.setup);
  const pull = syncState(branch.sync);
  const step = nextStep(branch);
  const off = pullsSwitchedOff(branch);
  const pulling = sync.loading || Boolean(pendingPull);

  useEffect(() => {
    if (!pendingPull) return;
    let stopped = false;
    let controller;
    let timer;
    const check = async () => {
      controller = new AbortController();
      try {
        // Read the outcome; another POST could start a second pull after this one ends.
        const result = await TripOpsService.gstBranchStatus(branch._id, controller.signal);
        if (stopped) return;
        const state = result?.branch?.sync;
        // The backend writes lastAttemptAt only when the pull finishes, even on failure.
        if (
          state?.lastAttemptAt &&
          state.lastAttemptAt !== pendingPull.lastAttemptAt &&
          FINISHED_STATES.includes(state.status)
        ) {
          setPendingPull(null);
          onSyncedRef.current?.();
          return;
        }
      } catch {
        // A failed status read says nothing about the pull; try again while mounted.
      }
      if (!stopped) timer = setTimeout(check, SYNC_POLL_MS);
    };
    timer = setTimeout(check, SYNC_POLL_MS);
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
    };
  }, [branch._id, pendingPull]);

  const runSync = async () => {
    const lastAttemptAt = branch.sync?.lastAttemptAt || null;
    try {
      const res = await sync.mutate({ id: branch._id });
      if (res?.running) {
        setPendingPull({ lastAttemptAt });
        toast.info(`${branch.name}: still pulling. The result shows on this card when it ends.`);
        onSynced?.();
        return;
      }
      const pulled = res?.pulled;
      toast.success(
        pulled == null
          ? `Pulled e-way bills for ${branch.name}`
          : `${branch.name}: ${pulled} bills pulled, ${res?.new ?? 0} new`,
      );
      onSynced?.();
    } catch (error) {
      toast.error(opsErrorMessage(error));
    }
  };

  return (
    <OpsCard
      title={branch.name || 'Unnamed branch'}
      className={selected ? 'ewb-card--selected' : ''}
      actions={
        onSelect ? (
          <button
            type="button"
            className="tops-link"
            aria-pressed={selected}
            onClick={() => onSelect(selected ? null : branch._id)}
          >
            {selected ? 'Show all branches' : 'Only this branch →'}
          </button>
        ) : null
      }
    >
      <span className={`ewb-branch-gstin${branch.gstin ? '' : ' is-missing'}`}>
        {branch.gstin || 'No GSTIN on record'}
      </span>
      <div className="ewb-branch-pills">
        <OpsPill tone={setup.tone} small>
          {setup.text}
        </OpsPill>
        <OpsPill tone={off ? 'warn' : pull.tone} small>
          {off ? 'Switched off at GNB' : pendingPull ? 'Still pulling' : pull.text}
        </OpsPill>
      </div>
      <OpsRows
        rows={[
          {
            label: 'Last good pull',
            value: branch.sync?.lastOkAt ? ago(branch.sync.lastOkAt) : null,
            missing: 'Never',
          },
          {
            label: 'Last try',
            value: branch.sync?.lastAttemptAt ? dayTime(branch.sync.lastAttemptAt) : null,
            missing: 'Never',
          },
          {
            label: 'Bills in last pull',
            value:
              branch.sync?.lastPulled != null
                ? `${branch.sync.lastPulled} (${branch.sync.lastNew ?? '—'} new)`
                : null,
          },
        ]}
      />
      {branch.sync?.lastError ? <p className="ewb-branch-error">{branch.sync.lastError}</p> : null}
      {off ? (
        <p className="ewb-branch-step">
          E-way bill pulls are switched off at GNB, so no bill arrives yet. Contact GNB support to
          turn them on.
        </p>
      ) : null}
      {step ? <p className="ewb-branch-step">{step}</p> : null}
      <div className="ewb-branch-foot">
        {branch.canSync && !off ? (
          <button
            type="button"
            className="tops-btn tops-btn--tinted tops-btn--sm"
            disabled={pulling}
            onClick={runSync}
          >
            {pulling ? 'Pulling…' : 'Sync now'}
          </button>
        ) : null}
        {step ? (
          <Link className="tops-btn tops-btn--sm" to={SETTINGS_LINK}>
            Open GST settings
          </Link>
        ) : null}
      </div>
    </OpsCard>
  );
}

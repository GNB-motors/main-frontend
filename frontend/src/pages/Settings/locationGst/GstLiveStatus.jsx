import OpsPill from '../../TripOps/shared/OpsPill';
import OpsRows from '../../TripOps/shared/OpsRows';
import { ago, dayTime } from '../../TripOps/shared/opsFormat';
import { isNotFound, opsErrorMessage } from '../../TripOps/shared/opsErrors';
import {
  nextStep,
  pullsSwitchedOff,
  setupState,
  syncState,
} from '../../TripOps/EwayBills/gstStatus';
import './locationGst.css';

/** The branch's live GST setup and pull state [20], when the GST integration is on. */
export default function GstLiveStatus({ status, loading, error }) {
  if (loading && !status) return <p className="lgst-check">Checking the live state…</p>;
  if (error) {
    return (
      <p className="lgst-check">
        {isNotFound(error)
          ? 'The live pull state is not available for your organisation yet.'
          : `The live state could not load: ${opsErrorMessage(error)}`}
      </p>
    );
  }
  if (!status) return null;
  const setup = setupState(status.setup);
  const pull = syncState(status.sync);
  const step = nextStep(status);
  const off = pullsSwitchedOff(status);
  return (
    <div className="lgst-live">
      <p className="lgst-live-title">Live state</p>
      <OpsRows
        rows={[
          {
            label: 'Setup',
            value: (
              <OpsPill tone={setup.tone} small>
                {setup.text}
              </OpsPill>
            ),
          },
          {
            label: 'Pull',
            value: (
              <OpsPill tone={off ? 'warn' : pull.tone} small>
                {off ? 'Switched off at GNB' : pull.text}
              </OpsPill>
            ),
          },
          {
            label: 'Last good pull',
            value: status.sync?.lastOkAt ? ago(status.sync.lastOkAt) : null,
            missing: 'Never',
          },
          {
            label: 'Last try',
            value: status.sync?.lastAttemptAt ? dayTime(status.sync.lastAttemptAt) : null,
            missing: 'Never',
          },
        ]}
      />
      {status.sync?.lastError ? <p className="lgst-error">{status.sync.lastError}</p> : null}
      {step ? <p className="lgst-check">{step}</p> : null}
    </div>
  );
}

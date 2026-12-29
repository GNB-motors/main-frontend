import { useState } from 'react';
import { toast } from 'react-toastify';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useApi } from '../../../hooks/useApi';
import { useMutation } from '../../../hooks/useMutation';
import TripOpsService from '../../../services/TripOpsService';
import GstApi from '../../GstPosition/GstPositionService';
import OpsNote from '../../TripOps/shared/OpsNote';
import OpsRows from '../../TripOps/shared/OpsRows';
import { opsErrorMessage } from '../../TripOps/shared/opsErrors';
import { tripOpsOn } from '../../TripOps/shared/tripOpsAccess';
import { checkGstin } from './gstin';
import { formFromSettings, formProblems, loginTestWords } from './locationGstModel';
import { assignmentPlan, defaultSelection, needsPassword, savePatches } from './gstRegistrations';
import GstFields from './GstFields';
import GstLocationPicker from './GstLocationPicker';
import GstLiveStatus from './GstLiveStatus';
import '../../TripOps/shared/tripOps.css';
import './locationGst.css';

const TITLES = {
  new: 'Set up GST',
  edit: 'Edit GST registration',
  assign: 'Assign locations',
};
const DESCRIPTIONS = {
  new: 'One GST registration usually covers every location, so every location starts ticked. Untick a location that is registered separately and give it its own registration.',
  edit: 'Changes apply to every location on this registration.',
  assign:
    'Tick the locations this GSTIN covers. A location on another GSTIN moves here; a location no registration covers gets no e-way bills.',
};

const sameValues = (a, b) =>
  ['gstin', 'transporterId', 'ewbUsername', 'ewbPassword', 'registeredOnGsp'].every(
    (k) => String(a[k] ?? '').trim() === String(b[k] ?? '').trim(),
  );

/**
 * The side panel for one GST registration (Settings › Locations):
 *  - new:    the fields plus the locations, every location ticked for the
 *            first registration (one GSTIN for the whole business);
 *  - edit:   the fields, the locations and the live pull state;
 *  - assign: only the locations (the table's Assign button).
 * Saving writes the registration to every ticked location with
 * PATCH /api/branches/:id/gst and clears it from unticked ones.
 */
export default function GstRegistrationSheet({
  mode,
  registration = null,
  branches,
  registrations,
  unassigned,
  onClose,
  onSaved,
}) {
  const initial = formFromSettings(registration || {});
  const [values, setValues] = useState(initial);
  const [selected, setSelected] = useState(() =>
    registration
      ? registration.branches.map((b) => String(b._id))
      : defaultSelection(branches, registrations, unassigned),
  );
  const [failedNames, setFailedNames] = useState([]);
  const [testResult, setTestResult] = useState(null);
  const test = useMutation((branchId) => GstApi.testAuth(branchId));
  const firstId = registration?.branches?.[0]?._id || null;
  const live = useApi((signal) => TripOpsService.gstBranchStatus(firstId, signal), [firstId], {
    enabled: mode === 'edit' && Boolean(firstId) && tripOpsOn('gstIntegration'),
    scopeKey: `branch-gst-status:${firstId}`,
  });
  const save = useMutation(async (patches) => {
    const failed = [];
    for (const patch of patches) {
      try {
        // One location at a time: a refused save names its location.
        await TripOpsService.saveBranchGst({ id: patch.id, ...patch.body });
      } catch (error) {
        failed.push({ id: patch.id, error });
      }
    }
    return { failed, saved: patches.length - failed.length };
  });

  const plan = assignmentPlan(registration, selected);
  const gst = checkGstin(values.gstin);
  const problems = [
    ...(mode !== 'assign' && gst.empty ? [{ field: 'gstin', message: 'Enter the GSTIN' }] : []),
    ...(mode !== 'assign' ? formProblems(values) : []),
    ...(mode === 'new' && !selected.length
      ? [{ field: 'locations', message: 'Tick at least one location' }]
      : []),
  ];
  const passwordNeeded = needsPassword(registration, plan, values.ewbPassword);
  const nothingChanged =
    mode !== 'new' && !plan.add.length && !plan.remove.length && sameValues(values, initial);
  // The test reads the SAVED login, so it says nothing about what is only typed.
  const loginTyped =
    Boolean(values.ewbPassword) || values.ewbUsername.trim() !== initial.ewbUsername.trim();
  const canSave =
    !save.loading && !test.loading && !problems.length && !passwordNeeded && !nothingChanged;
  const nameOf = (id) => branches.find((b) => String(b._id) === String(id))?.name || 'a location';

  /** Try the login that was just saved; null when it could not be tried at all. */
  const testSavedLogin = async (branchId) => {
    try {
      return await test.mutate(branchId);
    } catch {
      // The save itself went through. A test that cannot run (pulls switched off,
      // no access to the live state) says nothing about the login.
      return null;
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!canSave) return;
    try {
      const res = await save.mutate(savePatches(values, plan));
      onSaved?.();
      if (res?.failed?.length) {
        setFailedNames(res.failed.map((f) => nameOf(f.id)));
        toast.error(opsErrorMessage(res.failed[0].error));
        return;
      }
      const saved = `GST saved for ${res.saved} location${res.saved === 1 ? '' : 's'}`;
      const testId = loginTyped ? [...plan.keep, ...plan.add][0] : null;
      const login = testId ? await testSavedLogin(testId) : null;
      const told = loginTestWords(login);
      if (told.refused) toast.warn(`${saved}. ${told.text}`);
      else toast.success(told.text ? `${saved}. ${told.text}` : saved);
      onClose();
    } catch (error) {
      toast.error(opsErrorMessage(error));
    }
  };

  return (
    <Sheet open onOpenChange={(open) => !open && !save.loading && onClose()}>
      <SheetContent className="w-full !max-w-[min(560px,96vw)] gap-0 p-0">
        <form className="lgst-sheet" onSubmit={submit}>
          <SheetHeader className="flex-col items-start justify-start gap-1.5 px-6 pb-3.5 pt-[18px]">
            <SheetTitle className="text-[16px] leading-snug">
              {TITLES[mode]}
              {registration ? <span className="lgst-gstin"> · {registration.gstin}</span> : null}
            </SheetTitle>
            <SheetDescription className="text-[13px] leading-normal text-[var(--ui-ink-3)]">
              {DESCRIPTIONS[mode]}
            </SheetDescription>
          </SheetHeader>
          <div className="lgst-sheet-body">
            {mode === 'assign' ? (
              <OpsRows
                rows={[
                  { label: 'GSTIN', value: registration?.gstin, mono: true },
                  { label: 'Portal username', value: registration?.ewbUsername || null },
                ]}
              />
            ) : (
              <GstFields
                values={values}
                busy={save.loading}
                hasSavedPassword={Boolean(registration?.hasEwbPassword)}
                onChange={(field, value) => setValues((v) => ({ ...v, [field]: value }))}
              />
            )}
            {mode === 'edit' && firstId ? (
              <div className="tops-field">
                <label htmlFor="lgst-test">E-way bill portal login</label>
                <button
                  id="lgst-test"
                  type="button"
                  className="tops-btn tops-btn--sm"
                  disabled={test.loading || loginTyped}
                  onClick={async () => {
                    try {
                      const res = await test.mutate(firstId);
                      setTestResult({
                        ok: Boolean(res?.ok),
                        text: res?.ok
                          ? 'The portal accepted our login.'
                          : res?.message || 'The portal refused the login.',
                      });
                    } catch (error) {
                      setTestResult({
                        ok: false,
                        text: error?.message || 'The test could not be run.',
                      });
                    }
                  }}
                >
                  {test.loading ? 'Testing…' : 'Test the login'}
                </button>
                {loginTyped ? (
                  <span className="lgst-check">
                    The login you typed is tested when you save it.
                  </span>
                ) : testResult ? (
                  <span
                    className={`lgst-check${testResult.ok ? ' is-ok' : ' is-bad'}`}
                    role="status"
                  >
                    {testResult.text}
                  </span>
                ) : null}
              </div>
            ) : null}
            {registration?.mixedLogin ? (
              <OpsNote tone="warn">
                The locations on this GSTIN have different portal usernames. Saving sets one login
                for all of them.
              </OpsNote>
            ) : null}
            <GstLocationPicker
              branches={branches}
              selected={selected}
              onChange={setSelected}
              registration={registration}
              registrations={registrations}
              busy={save.loading}
            />
            {mode !== 'new' && !selected.length ? (
              <OpsNote tone="warn">
                No location keeps this GSTIN, so its e-way bills stop being pulled.
              </OpsNote>
            ) : null}
            {passwordNeeded || (mode === 'assign' && plan.add.length) ? (
              <div className="tops-field">
                <label htmlFor="lgst-assign-pass">Portal password for the added locations</label>
                <input
                  id="lgst-assign-pass"
                  aria-label="Portal password for the added locations"
                  type="password"
                  className="tops-input"
                  value={values.ewbPassword}
                  autoComplete="new-password"
                  disabled={save.loading}
                  onChange={(event) =>
                    setValues((v) => ({ ...v, ewbPassword: event.target.value }))
                  }
                />
                <span className="lgst-check">
                  {passwordNeeded
                    ? 'The saved password is never sent back, so type it once to copy it to the added locations.'
                    : 'Leave blank to keep each location’s saved password.'}
                </span>
              </div>
            ) : null}
            {mode === 'edit' && tripOpsOn('gstIntegration') ? (
              <GstLiveStatus
                status={live.data?.branch || null}
                loading={live.loading}
                error={live.error}
              />
            ) : null}
            {failedNames.length ? (
              <OpsNote tone="bad">
                Not saved for {failedNames.join(', ')}. The other locations are saved; save again to
                retry.
              </OpsNote>
            ) : null}
            {problems.length ? (
              <p className="lgst-check is-bad" role="status">
                {problems[0].message}
              </p>
            ) : null}
          </div>
          <div className="lgst-sheet-foot">
            <button
              type="button"
              className="tops-btn tops-btn--sm"
              disabled={save.loading}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="tops-btn tops-btn--primary tops-btn--sm"
              disabled={!canSave}
            >
              {save.loading
                ? 'Saving…'
                : test.loading
                  ? 'Testing the login…'
                  : mode === 'assign'
                    ? 'Save locations'
                    : 'Save GST'}
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Camera, Check, FileText, Loader2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import SearchableSelect from '../../components/SearchableDropdown/SearchableSelect';
import { getVehicleList } from '../../services/vehicleListService';
import billPhotoService from '../../services/billPhotoService';
import safeText from '../../utils/redactSensitive';
import './AddBillPhotoDialog.css';
import BillsTable from './BillsTable';

const normalise = (value) =>
  String(value || '')
    .replace(/[\s-]/g, '')
    .toUpperCase();
const REVIEW_REASONS = {
  VEHICLE_NO_MISMATCH: 'The registration read from the bill differs from the selected truck.',
  MISSING_LITRES: 'Litres could not be read.',
  MISSING_RATE: 'The fuel rate could not be read.',
  LOW_OCR_CONFIDENCE: 'The photo could not be read with enough confidence.',
  FUEL_OCR_LOW_STATUS: 'Some bill details need checking.',
  ODOMETER_UNRESOLVED: 'An odometer reading is still needed.',
};

/**
 * The words of a failed upload.
 *
 * A message a person wrote is kept as it is. A raw message from the machine is
 * not shown to the owner.
 */
const plainFailure = (err) => {
  const message = typeof err?.message === 'string' ? err.message.trim() : '';
  if (!message) return 'The bill could not be uploaded. Please try again.';
  const technical =
    /\bstatus\b|\bHTTP\b|\d{3}\s*(error|status)?|at\s+\S+\s*\(|\d+:\d+|[A-Za-z]:\\|\/[a-z]+\//i.test(
      message,
    );
  return technical ? 'The bill could not be uploaded. Please try again.' : message;
};

/** Compact photo capture. The selected vehicle is explicit; OCR never silently changes it. */
function SingleBillDialog({
  open,
  onOpenChange,
  onConfirmed = null,
  vehicleId = '',
  registrationNumber = '',
}) {
  const [fuelType, setFuelType] = useState('DIESEL');
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [stage, setStage] = useState('pick');
  const [fillingType, setFillingType] = useState('');
  const [error, setError] = useState(null);
  const [failure, setFailure] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState(vehicleId);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [result, setResult] = useState(null);
  const [guidance, setGuidance] = useState(null);
  const fileInput = useRef(null);
  const busy = useRef(false);
  const request = useRef(null);
  const uploading = stage === 'uploading';

  useEffect(() => {
    if (!open) return undefined;
    setFile(null);
    setError(null);
    setFailure(null);
    setStage('pick');
    setFillingType('');
    setResult(null);
    setGuidance(null);
    setSelectedVehicleId(vehicleId);
    setFuelType('DIESEL');
    if (vehicleId) return undefined;
    const controller = new AbortController();
    setLoadingVehicles(true);
    getVehicleList({ signal: controller.signal })
      .then((rows) => {
        if (controller.signal.aborted) return;
        setVehicles(rows || []);
        if (registrationNumber) {
          const match = rows.find(
            (row) => normalise(row.registrationNumber) === normalise(registrationNumber),
          );
          setSelectedVehicleId(match ? String(match._id || match.id) : '');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError('Could not load the vehicle list. Close and reopen to try again.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingVehicles(false);
      });
    return () => controller.abort();
  }, [open, vehicleId, registrationNumber]);
  useEffect(() => () => request.current?.abort(), []);

  const selected = vehicles.find(
    (vehicle) => String(vehicle._id || vehicle.id) === selectedVehicleId,
  );
  const plate = registrationNumber || selected?.registrationNumber || 'selected truck';
  const pick = (next) => {
    if (!next) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(next.type)) {
      setError('Choose a JPG, PNG, WEBP or PDF bill.');
      return;
    }
    if (next.size > 10 * 1024 * 1024) {
      setError('The bill must be smaller than 10 MB.');
      return;
    }
    setFile(next);
    setError(null);
  };
  const close = () => {
    if (!busy.current) onOpenChange(false);
  };
  const upload = async () => {
    if (busy.current || !file || !selectedVehicleId || !fillingType) return;
    busy.current = true;
    setStage('uploading');
    setError(null);
    setFailure(null);
    const controller = new AbortController();
    request.current = controller;
    try {
      const body = new FormData();
      body.append('fuelPhoto', file);
      body.append('vehicleId', selectedVehicleId);
      body.append('fuelType', fuelType);
      body.append('fillingType', fillingType);
      const saved = await billPhotoService.uploadBillPhoto({ body, signal: controller.signal });
      if (controller.signal.aborted) return;
      // The server may file the photo somewhere else or ask for a retake. Its
      // wording is shown as it was written; nothing else about the read is.
      if (saved?.guidance) setGuidance(saved.guidance);
      if (!saved?.id && !saved?.fuelLog?._id)
        throw new Error('The server did not confirm that the bill was saved.');
      setResult(saved);
      setStage('saved');
      onConfirmed?.(saved);
    } catch (err) {
      if (!controller.signal.aborted) {
        if (err?.response?.data?.guidance) setGuidance(err.response.data.guidance);
        setFailure(plainFailure(err));
        setStage('confirm');
      }
    } finally {
      busy.current = false;
    }
  };
  const reviewReasons = result?.reviewReasons || result?.fuelLog?.reviewReasons || [];
  const needsReview = (result?.reviewStatus || result?.fuelLog?.reviewStatus) === 'NEEDS_REVIEW';

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy.current) onOpenChange(next);
      }}
    >
      <DialogContent className="bp-dialog" aria-busy={uploading}>
        <button
          type="button"
          className="bp-close"
          aria-label="Close"
          onClick={close}
          disabled={uploading}
        >
          <X size={18} aria-hidden="true" />
        </button>
        <DialogHeader className="bp-dialog-head">
          <DialogTitle>Add bill photo</DialogTitle>
          <DialogDescription>
            {registrationNumber
              ? `Upload a fuel bill for ${registrationNumber}. Review and confirm before saving.`
              : 'Photograph the slip. Choose its truck, then review and confirm before saving.'}
          </DialogDescription>
        </DialogHeader>
        <div className="bp-dialog-body">
          {stage === 'pick' ? (
            <>
              <div className="bp-field">
                <label htmlFor="bill-photo-kind">Bill type</label>
                <SearchableSelect id="bill-photo-kind" value={fuelType} onValueChange={setFuelType}>
                  <option value="DIESEL">Diesel slip</option>
                  <option value="ADBLUE">DEF (AdBlue) slip</option>
                </SearchableSelect>
              </div>
              {!vehicleId ? (
                <div className="bp-field">
                  <label htmlFor="bill-photo-vehicle">Vehicle</label>
                  <SearchableSelect
                    id="bill-photo-vehicle"
                    value={selectedVehicleId}
                    onValueChange={setSelectedVehicleId}
                    disabled={loadingVehicles || Boolean(registrationNumber)}
                    placeholder={loadingVehicles ? 'Loading vehicles…' : 'Choose a truck'}
                  >
                    <option value="" disabled>
                      Choose a truck
                    </option>
                    {vehicles.map((vehicle) => (
                      <option
                        key={vehicle._id || vehicle.id}
                        value={String(vehicle._id || vehicle.id)}
                      >
                        {vehicle.registrationNumber}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>
              ) : null}
              <button
                type="button"
                className={`bp-drop${dragging ? ' bp-drop--active' : ''}`}
                onClick={() => fileInput.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  pick(event.dataTransfer?.files?.[0]);
                }}
              >
                <Camera size={26} aria-hidden="true" />
                <span>Drop a bill photo or click to choose</span>
                <small>JPG, PNG or PDF · up to 10 MB</small>
              </button>
              {!file ? <p className="bp-help">Choose a bill photo to upload.</p> : null}
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                aria-label="Bill photo"
                className="sr-only"
                onChange={(event) => {
                  pick(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
              {file ? (
                <div className="bp-file">
                  <FileText size={18} aria-hidden="true" />
                  <span>{file.name}</span>
                  <button
                    type="button"
                    className="bp-file-remove"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => setFile(null)}
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : null}
            </>
          ) : stage === 'confirm' ? (
            <>
              <div className="bp-confirm">
                <FileText size={22} aria-hidden="true" />
                <div>
                  <strong>{file?.name}</strong>
                  <span>
                    {plate} · {fuelType === 'DIESEL' ? 'Diesel' : 'DEF (AdBlue)'}
                  </span>
                </div>
              </div>
              <div className="bp-field">
                <label htmlFor="bill-photo-fill">Tank full?</label>
                <SearchableSelect
                  id="bill-photo-fill"
                  value={fillingType}
                  onValueChange={setFillingType}
                  placeholder="Choose full or partial"
                >
                  <option value="" disabled>
                    Choose full or partial
                  </option>
                  <option value="FULL_TANK">Yes — full tank</option>
                  <option value="PARTIAL">No — partial fill</option>
                </SearchableSelect>
              </div>
              <p className="bp-help">
                The bill will be saved to <strong>{plate}</strong>. Fuel figures and the receipt
                time are read from the photo. Uncertain or mismatched details are marked for review.
              </p>
            </>
          ) : uploading ? (
            <div className="bp-progress" role="status">
              <Loader2 size={26} className="animate-spin" aria-hidden="true" />
              <strong>Reading and saving your bill…</strong>
              <span>This may take a moment. Keep this window open.</span>
            </div>
          ) : (
            <div className="bp-success" role="status">
              <Check size={28} aria-hidden="true" />
              <strong>Bill saved for {plate}</strong>
              <span>
                {needsReview
                  ? 'Some details could not be read. Review the results below.'
                  : 'The bill was saved. Check Mileage to see it.'}
              </span>
              {reviewReasons.length ? (
                <ul>
                  {reviewReasons.map((reason) => (
                    <li key={reason}>
                      {REVIEW_REASONS[reason] || 'Some details could not be read.'}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}
          {failure ? (
            <div role="alert" className="bp-error">
              <strong>The bill could not be saved.</strong>
              <span>{failure}</span>
              <Button size="sm" onClick={upload}>
                Try again
              </Button>
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="bp-error">
              {error}
            </p>
          ) : null}
          {guidance?.message ? (
            <p
              role="status"
              className={
                guidance.status === 'filed_elsewhere'
                  ? 'mt-2 rounded border border-blue-200 bg-blue-50 p-2 text-xs text-blue-800'
                  : 'mt-2 rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800'
              }
            >
              {safeText(guidance.message)}
            </p>
          ) : null}
        </div>
        <div className="bp-dialog-foot">
          {stage === 'saved' ? (
            <Button size="sm" onClick={close}>
              Done
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={
                  stage === 'confirm'
                    ? () => {
                        setError(null);
                        setStage('pick');
                      }
                    : close
                }
              >
                {stage === 'confirm' ? 'Back' : 'Cancel'}
              </Button>
              <Button
                size="sm"
                disabled={
                  uploading || !file || !selectedVehicleId || (stage === 'confirm' && !fillingType)
                }
                onClick={
                  stage === 'pick'
                    ? () => {
                        setError(null);
                        setStage('confirm');
                      }
                    : upload
                }
              >
                {uploading ? 'Uploading…' : stage === 'confirm' ? 'Upload & save' : 'Upload'}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// What a picked photo is doing, in a few words.
const PICKED_WORDS = {
  hashing: 'Checking…',
  ready: 'Ready to upload',
  queued: 'Waiting to upload',
  sending: 'Uploading…',
  failed: 'Upload failed',
  duplicate: 'Already added, not sent again',
};
const REMOVABLE = new Set(['ready', 'queued', 'failed', 'duplicate']);
const BILL_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
// The server refuses a page bigger than this.
const MAX_BILL_BYTES = 10 * 1024 * 1024;
const photos = (n) => `${n} ${n === 1 ? 'photo' : 'photos'}`;

/** A small preview of a picked photo, made in the browser. */
function PickedThumb({ file }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file || !URL.createObjectURL) return undefined;
    const local = URL.createObjectURL(file);
    setUrl(local);
    return () => URL.revokeObjectURL(local);
  }, [file]);
  return url ? (
    <img className="bp-upload__thumb" src={url} alt="" />
  ) : (
    <span className="bp-upload__thumb" aria-hidden="true" />
  );
}

/**
 * Many bills at once. Picked photos wait until the owner presses Upload, then
 * go one at a time. The server reads each photo and suggests its truck; the
 * owner confirms it below, or later in Approvals.
 */
function BillQueueDialog({
  open,
  onOpenChange,
  rows = [],
  queue,
  vehicles = [],
  vehiclesError = null,
  onRetryVehicles = null,
  onUnavailable,
}) {
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState(null);

  const addFiles = (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    if (list.some((file) => !BILL_IMAGE_TYPES.includes(file.type))) {
      setError('Choose JPG, PNG or WEBP bill photos.');
      return;
    }
    if (list.some((file) => file.size > MAX_BILL_BYTES)) {
      setError('Each bill photo must be smaller than 10 MB.');
      return;
    }
    setError(null);
    queue?.add?.(list);
  };
  const picked = rows.filter((row) => PICKED_WORDS[row.status]);
  const uploaded = rows.filter((row) => row.status === 'sent' || row.status === 'confirmed');
  const ready = rows.filter((row) => row.status === 'ready').length;
  const checking = rows.some((row) => row.status === 'hashing');
  const run = Math.max(0, ...rows.map((row) => row.run || 0));
  const inRun = run ? rows.filter((row) => row.run === run) : [];
  const running = inRun.some((row) => row.status === 'queued' || row.status === 'sending');
  const finished = inRun.filter((row) => !['queued', 'sending'].includes(row.status)).length;
  const waiting = rows.filter((row) => row.status === 'sent').length;
  const changeOpen = (next) => {
    if (!next && waiting)
      toast.info(
        <>
          {waiting} bills not confirmed yet are waiting in{' '}
          <Link to="/approvals?type=office">Approvals</Link>
        </>,
      );
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="bp-dialog">
        <DialogHeader className="bp-dialog-head">
          <DialogTitle>Add bill photos</DialogTitle>
          <DialogDescription>
            1. Choose one or more photos. 2. Press Upload. 3. Check the trucks and confirm.
          </DialogDescription>
        </DialogHeader>
        <div className="bp-dialog-body">
          <button
            type="button"
            className={`bp-drop${dragging ? ' bp-drop--active' : ''}`}
            onClick={() => input.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              addFiles(event.dataTransfer?.files);
            }}
          >
            <Camera size={26} aria-hidden="true" />
            <span>Drop bill photos or tap to choose</span>
            <small>JPG, PNG or WEBP · one or many · up to 10 MB each</small>
          </button>
          <input
            ref={input}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            aria-label="Bill photo"
            className="sr-only"
            onChange={(event) => {
              addFiles(event.target.files);
              event.target.value = '';
            }}
          />
          {error ? (
            <p role="alert" className="bp-error">
              {error}
            </p>
          ) : null}
          {!rows.length ? (
            <p className="bp-help">
              Choose the bill photos, then press Upload. No photo?{' '}
              <Link to="/mileage-tracking/new">Enter by hand</Link>
            </p>
          ) : null}
          {running ? (
            <div className="bp-uploads-progress" role="status">
              <strong>{`Uploading ${Math.min(finished + 1, inRun.length)} of ${inRun.length}…`}</strong>
              <div className="bp-bar">
                <div
                  className="bp-bar-fill"
                  style={{ width: `${(finished / inRun.length) * 100}%` }}
                />
              </div>
              <span>You can close this and keep working. The upload goes on.</span>
            </div>
          ) : null}
          {picked.length ? (
            <ul className="bp-uploads" aria-label="Photos to upload">
              {picked.map((row) => (
                <li key={row.id} className={`bp-upload bp-upload--${row.status}`}>
                  <PickedThumb file={row.file} />
                  <span className="bp-upload__text">
                    <span className="bp-upload__name">{row.name}</span>
                    <span className="bp-upload__state">
                      {row.status === 'sending' || row.status === 'hashing' ? (
                        <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                      ) : null}
                      {PICKED_WORDS[row.status]}
                    </span>
                  </span>
                  {row.status === 'failed' ? (
                    <Button size="sm" variant="outline" onClick={() => queue?.retry?.(row.id)}>
                      Try again
                    </Button>
                  ) : null}
                  {REMOVABLE.has(row.status) ? (
                    <button
                      type="button"
                      className="bp-file-remove"
                      aria-label={`Remove ${row.name}`}
                      onClick={() => queue?.remove?.(row.id)}
                    >
                      <X size={15} />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {uploaded.length ? (
            <p className="bp-help">
              <strong>Uploaded.</strong> Check the truck of each bill, then confirm.
            </p>
          ) : null}
          <BillsTable
            rows={uploaded}
            via="UPLOAD"
            vehicles={vehicles}
            vehiclesError={vehiclesError}
            onRetryVehicles={onRetryVehicles}
            queue={queue}
            onUnavailable={onUnavailable}
            onSaved={(ids) => queue?.removeSaved?.(ids)}
          />
          {waiting > 0 && (
            <p>
              {waiting} bills not confirmed yet are waiting in{' '}
              <Link to="/approvals?type=office">Approvals</Link>
            </p>
          )}
        </div>
        <div className="bp-dialog-foot flex-wrap">
          <Button variant="outline" size="sm" onClick={() => changeOpen(false)}>
            Close
          </Button>
          <Button size="sm" disabled={!ready || checking} onClick={() => queue?.start?.()}>
            {ready ? `Upload ${photos(ready)}` : running ? 'Uploading…' : 'Upload'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * One dialog, two ways in. A single bill with an explicit truck (vehicle
 * screens) or a queue of many bills whose truck is suggested and confirmed
 * later (Diesel & Mileage).
 */
export default function AddBillPhotoDialog(props) {
  return props.queue ? <BillQueueDialog {...props} /> : <SingleBillDialog {...props} />;
}

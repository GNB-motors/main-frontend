import { useState } from 'react';
import { Flag } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../ui/dialog';
import { useMutation } from '../../hooks/useMutation';
import { reportMetric } from '../../services/LearningService';
import { describeError } from '../../errors/errorMessages';
import './reviewSurfaces.css';

/** Freeze the number and its subject when opened: a refresh must not change a report. */
export default function MetricDisputeButton({
  subjectType,
  subjectId,
  metric,
  label,
  value,
  unit = '',
  shownAt,
  triggerContent,
}) {
  const [snapshot, setSnapshot] = useState(null);
  const [note, setNote] = useState('');
  const [reportedFor, setReportedFor] = useState(null);
  const currentKey = `${subjectType}:${subjectId}:${metric}:${value}`;
  const canReport = Boolean(subjectId) && typeof value === 'number' && Number.isFinite(value);
  const write = useMutation(reportMetric);
  if (!canReport && !snapshot) return null;
  const close = () => {
    if (!write.loading) {
      setSnapshot(null);
      write.reset();
    }
  };
  const submit = async (event) => {
    event.preventDefault();
    try {
      const result = await write.mutate({ ...snapshot.payload, note: note.trim() });
      if (result !== undefined) {
        setSnapshot(null);
        setReportedFor(snapshot.key);
      }
    } catch {
      /* Keep the report open with its original number and the user's note. */
    }
  };
  return (
    <span className="ir-metric-report">
      <button
        hidden={!canReport}
        type="button"
        className={triggerContent ? 'ir-metric-report-trigger' : 'ir-flag-badge'}
        aria-label={`Report a problem with ${label}`}
        title={`Report a problem with ${label}`}
        onClick={() => {
          write.reset();
          setReportedFor(null);
          setNote('');
          setSnapshot({
            key: currentKey,
            label,
            unit,
            payload: {
              subjectType,
              subjectId: String(subjectId),
              metric,
              shownValue: value,
              shownAt: shownAt || new Date().toISOString(),
            },
          });
        }}
      >
        {triggerContent ?? (
          <>
            <Flag size={11} aria-hidden="true" />
            Flag
          </>
        )}
      </button>
      {reportedFor === currentKey ? (
        <span className="ir-caption" role="status">
          Reported for review
        </span>
      ) : null}
      <Dialog
        open={Boolean(snapshot)}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogContent className="ir-dialog">
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>Report a number</DialogTitle>
              <DialogDescription>
                Tell us what looks wrong. The number stays on record while it is reviewed.
              </DialogDescription>
            </DialogHeader>
            <div className="ir-form">
              <div className="ir-note">
                <strong>{snapshot?.label}</strong>
                <span>
                  {snapshot?.payload.shownValue?.toLocaleString('en-IN')} {snapshot?.unit}
                </span>
              </div>
              <label>
                What looks wrong? <span className="ir-caption">Optional</span>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={1000}
                  rows={4}
                  disabled={write.loading}
                />
              </label>
              {write.error ? (
                <p className="ir-error" role="alert">
                  {describeError(write.error).message}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <button type="button" className="ir-button" onClick={close} disabled={write.loading}>
                Cancel
              </button>
              <button
                type="submit"
                className="ir-button ir-button--primary"
                disabled={write.loading}
              >
                {write.loading ? 'Sending…' : 'Send report'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </span>
  );
}

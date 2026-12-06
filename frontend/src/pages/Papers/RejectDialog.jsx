import { useEffect, useState } from 'react';

/**
 * Rejecting an e-way bill is never a one-click act and never automatic.
 *
 * The dialog asks for the reason first: the reason is what goes to the
 * portal and what stays on the record. Without a reason the button stays
 * disabled — there is no way to reject a bill by accident.
 */
export default function RejectDialog({ open, subject, onCancel, onConfirm, busy, error }) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) setReason('');
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[10060] flex items-center justify-center p-4"
      style={{ background: 'rgba(4, 8, 16, 0.55)', backdropFilter: 'blur(3px)' }}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel?.();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label="Reject this e-way bill"
        className="w-full max-w-md rounded-[var(--rd-radius)] border border-[var(--rd-line)] bg-[var(--rd-card)] p-5 shadow-[var(--rd-shadow)]"
      >
        <h2 className="m-0 text-[16px] font-semibold text-[var(--rd-ink)]">
          Reject {subject ? `${subject} ` : ''}this e-way bill?
        </h2>
        <p className="mt-1 mb-3 text-[13px] leading-relaxed text-[var(--rd-ink-2)]">
          Rejecting is never automatic and never a single click — the reason goes to the portal and
          stays on the record. A bill nobody rejected is deemed accepted after 72 hours.
        </p>
        <span
          id="reject-reason-label"
          className="block text-[13px] font-semibold text-[var(--rd-ink)]"
        >
          Reason
        </span>
        <textarea
          id="reject-reason"
          aria-labelledby="reject-reason-label"
          className="mt-1 w-full rounded-[var(--rd-radius)] border border-[var(--rd-line)] bg-[var(--rd-card)] p-2 text-[13px] text-[var(--rd-ink)]"
          rows={3}
          value={reason}
          placeholder="e.g. the material was short-loaded — 18.4 t against 20 t on the bill"
          onChange={(event) => setReason(event.target.value)}
        />
        {error ? (
          <p className="mt-2 mb-0 text-[13px] text-[var(--rd-act-ink)]" role="alert">
            {error}
          </p>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="rounded-[var(--rd-radius)] border border-[var(--rd-line)] px-3 py-1.5 text-[13px] font-semibold text-[var(--rd-ink)]"
            onClick={() => onCancel?.()}
          >
            Cancel
          </button>
          <button
            type="button"
            className="rounded-[var(--rd-radius)] bg-[var(--rd-act)] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50"
            disabled={busy || reason.trim().length === 0}
            onClick={() => onConfirm?.(reason.trim())}
          >
            {busy ? 'Rejecting…' : 'Reject the bill'}
          </button>
        </div>
      </div>
    </div>
  );
}

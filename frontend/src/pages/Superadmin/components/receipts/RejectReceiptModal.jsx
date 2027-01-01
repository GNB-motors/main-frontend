import { useEffect, useId, useRef } from 'react';

/** The words of the question: a saved fill, a waiting chat row or a guided receipt. */
const wordsFor = ({ draft, isChat, isReady }) => {
  if (!isReady) {
    const truck = draft?.vehicleId?.registrationNumber || draft?.vehicleReg || 'this truck';
    return {
      title: 'Take this fill out of the totals?',
      body: `This fill was saved automatically and counts in the fuel, cost and mileage of ${truck}. If it is not a fill, it is taken out of all three. The photo and the message are kept. This cannot be undone here.`,
      placeholder: 'e.g. The same fill is already recorded…',
      confirm: 'Remove this fill',
    };
  }
  if (isChat) {
    return {
      title: 'This photo is not a fill',
      body: 'This row is kept as “not a fill”. The photo is not deleted — it stays in the inbox so you can find it later.',
      placeholder: 'e.g. A photo of the pump, not a bill…',
      confirm: 'Keep as not a fill',
    };
  }
  return {
    title: 'Reject Fuel Receipt',
    body: 'State the reason for rejection (this will be recorded in the audit trail and sent to the driver):',
    placeholder: 'e.g. Unclear bill photo, incorrect vehicle registration, suspicious pump rate…',
    confirm: 'Confirm Rejection',
  };
};

const RejectReceiptModal = ({
  draft,
  isChat,
  isReady,
  busy,
  reason,
  setReason,
  error,
  onClose,
  onConfirm,
}) => {
  const titleId = useId();
  const dialogRef = useRef(null);
  useEffect(() => dialogRef.current?.focus(), []);
  useEffect(() => {
    // Caught before the drawer behind, which would take the same press as its own.
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const words = wordsFor({ draft, isChat, isReady });
  return (
    <div
      className="ra-modal-overlay"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="ra-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="ra-modal__head" id={titleId}>
          {words.title}
        </div>
        <div className="ra-modal__body">
          <p style={{ margin: '0 0 10px 0', fontSize: '14px', color: 'var(--foreground)' }}>
            {words.body}
          </p>
          <textarea
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={words.placeholder}
            className="ra-modal__textarea"
            aria-label="Rejection reason"
          />
          {error && (
            <div className="ra-alert ra-alert--error" role="alert">
              {error}
            </div>
          )}
        </div>
        <div className="ra-modal__foot">
          <button type="button" className="ra-btn ra-btn--ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="ra-btn ra-btn--reject"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Saving…' : words.confirm}
          </button>
        </div>
      </div>
    </div>
  );
};

export default RejectReceiptModal;

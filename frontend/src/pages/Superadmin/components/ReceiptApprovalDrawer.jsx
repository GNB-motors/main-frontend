import React, { useState, useEffect, useRef } from 'react';
import { X, Receipt, AlertTriangle, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';
import ReceiptApprovalActions from './receipts/ReceiptApprovalActions';
import ReceiptReviewBody from './receipts/ReceiptReviewBody';
import ReceiptStateTags from './receipts/ReceiptStateTags';
import { useReceiptReview } from './receipts/useReceiptReview';

const ReceiptApprovalDrawer = ({
  draftId,
  isOpen,
  onClose,
  onUpdated,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  basePath,
  navigate,
}) => {
  const review = useReceiptReview(draftId, { enabled: isOpen, onUpdated });
  const { draft, loading, loadDraft, actionBusy, actionError, unsavedEdits } = review;
  const { rejectModalOpen, setRejectModalOpen } = review.actions;
  const [closeNotice, setCloseNotice] = useState('');

  // Handle escape key
  useEffect(() => {
    const handleKey = (e) => {
      if (!isOpen) return;
      if (e.key === 'Escape' && !rejectModalOpen) closeRef.current();
      if (e.key === 'Escape' && rejectModalOpen) setRejectModalOpen(false);
      // The arrows move the caret while a person types; they never change the receipt then.
      if (rejectModalOpen || e.target?.closest?.('input, textarea, select')) return;
      if (e.key === 'ArrowLeft' && hasPrev) onPrev?.();
      if (e.key === 'ArrowRight' && hasNext) onNext?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onPrev, onNext, hasPrev, hasNext, rejectModalOpen, setRejectModalOpen]);

  // A notice belongs to the receipt it was given on.
  useEffect(() => setCloseNotice(''), [draftId]);

  // The drawer closes only when nothing would be lost.
  const closeDrawer = () => {
    if (actionBusy) {
      setCloseNotice('Saving — please wait for it to finish.');
      return;
    }
    // A rejection in progress owns the screen: its own words are on it.
    if (rejectModalOpen) return;
    if (unsavedEdits) {
      setCloseNotice('You have unsaved changes');
      return;
    }
    onClose?.();
  };
  // Escape must reach the same guard without re-registering the listener.
  const closeRef = useRef(closeDrawer);
  closeRef.current = closeDrawer;

  if (!isOpen) return null;

  const activeDraft = !loading && draft && draft._id === draftId ? draft : null;
  const veh = activeDraft?.vehicleId?.registrationNumber || activeDraft?.vehicleReg || '—';

  return (
    <div
      className="ra-drawer-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        // Only a press that starts on the dimmed background closes the drawer:
        // a drag that starts inside the panel and ends outside must not.
        if (event.target !== event.currentTarget) return;
        closeDrawer();
      }}
    >
      <div className="ra-drawer" role="presentation">
        {/* Drawer Header */}
        <div className="ra-drawer__header">
          <div className="ra-drawer__header-left">
            <span className="ra-drawer__veh-badge">
              <Receipt size={16} />
              {veh}
            </span>
            {activeDraft && <ReceiptStateTags draft={activeDraft} />}
          </div>

          <div className="ra-drawer__header-right">
            {hasPrev && (
              <button
                type="button"
                className="ra-drawer__nav-btn"
                onClick={onPrev}
                title="Previous Receipt (←)"
                aria-label="Previous Receipt"
              >
                <ChevronLeft size={16} />
              </button>
            )}
            {hasNext && (
              <button
                type="button"
                className="ra-drawer__nav-btn"
                onClick={onNext}
                title="Next Receipt (→)"
                aria-label="Next Receipt"
              >
                <ChevronRight size={16} />
              </button>
            )}
            {activeDraft && (
              <button
                type="button"
                className="ra-drawer__nav-btn"
                onClick={() => navigate(`${basePath}/${activeDraft._id}`)}
                title="Open Full Detail Page"
                aria-label="Open Full Detail Page"
              >
                <ExternalLink size={15} />
              </button>
            )}
            <button
              type="button"
              className="ra-drawer__close"
              onClick={closeDrawer}
              title="Close Drawer (Esc)"
              aria-label="Close Drawer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Drawer Content */}
        <div className="ra-drawer__body">
          {loading ? (
            <div className="ra-state" style={{ minHeight: '400px' }}>
              <div className="ra-spinner" />
              <div className="ra-state__title" style={{ marginTop: 12 }}>
                Loading the receipt…
              </div>
            </div>
          ) : !draft ? (
            <div className="ra-state" style={{ minHeight: '300px' }}>
              <AlertTriangle size={28} color="var(--amber-500, #F59E0B)" />
              <div className="ra-state__title">
                {actionError ? 'This receipt did not load' : 'Draft not found'}
              </div>
              {actionError && (
                <button
                  type="button"
                  className="ra-btn ra-btn--ghost"
                  style={{ marginTop: 14 }}
                  onClick={loadDraft}
                >
                  Try again
                </button>
              )}
            </div>
          ) : (
            <ReceiptReviewBody key={draft._id} review={review} />
          )}
        </div>

        {/* A refusal belongs to this row: the words sit in the drawer. */}
        {closeNotice && (
          <div className="ra-alert" role="alert">
            <AlertTriangle size={16} />
            <span>{closeNotice}</span>
          </div>
        )}
        {actionError && !rejectModalOpen && (
          <div className="ra-alert ra-alert--error" role="alert">
            <AlertTriangle size={16} />
            <span>{actionError}</span>
          </div>
        )}

        {activeDraft && <ReceiptApprovalActions review={review} />}
      </div>
    </div>
  );
};

export default ReceiptApprovalDrawer;

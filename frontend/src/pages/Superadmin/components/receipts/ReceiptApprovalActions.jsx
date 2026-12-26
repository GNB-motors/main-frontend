import { Archive, CheckCircle2, Store, XCircle } from 'lucide-react';
import { getUserRole } from '../../../../utils/session';
import RejectReceiptModal from './RejectReceiptModal';
import { isChatRow } from './chatDraft';
import { canRemoveSaved, stateOf } from './receiptState';

/** What a person can do with an open receipt, and the question before a refusal. */
const ReceiptApprovalActions = ({ review }) => {
  const { draft, actionBusy, actionError, actions } = review;
  if (!draft) return null;
  const {
    visibleMissing,
    shakeCount,
    publishButtonRef,
    handleClear,
    handleMarket,
    handlePublish,
    handleReject,
    rejectModalOpen,
    setRejectModalOpen,
    rejectReason,
    setRejectReason,
  } = actions;
  const isReady = draft.status === 'READY';
  const isChat = isChatRow(draft);

  return (
    <>
      <div className="ra-drawer__footer">
        <div className="ra-drawer__footer-left">
          <span className="ra-drawer__footer-id">Ref #{draft._id.slice(-8)}</span>
        </div>
        <div className="ra-drawer__footer-actions">
          {isReady ? (
            <>
              <button
                type="button"
                className="ra-btn ra-btn--clear"
                onClick={handleClear}
                disabled={actionBusy}
              >
                <Archive size={16} />
                Clear
              </button>
              {isChat && (
                <button
                  type="button"
                  className="ra-btn ra-btn--clear"
                  onClick={handleMarket}
                  disabled={actionBusy}
                >
                  <Store size={16} />
                  Market truck
                </button>
              )}
              <button
                type="button"
                className="ra-btn ra-btn--reject"
                onClick={() => setRejectModalOpen(true)}
                disabled={actionBusy}
              >
                <XCircle size={16} />
                {isChat ? 'Not a fill' : 'Reject'}
              </button>
              <button
                key={`publish-${shakeCount}`}
                ref={publishButtonRef}
                type="button"
                className={`ra-btn ra-btn--publish${visibleMissing.length ? ' ra-btn--blocked ra-btn--shake' : ''}`}
                onClick={handlePublish}
                disabled={actionBusy}
                aria-describedby={visibleMissing.length ? 'ra-key-blocked-message' : undefined}
              >
                <CheckCircle2 size={16} />
                {actionBusy ? 'Publishing…' : 'Approve & Publish'}
              </button>
              {visibleMissing.length > 0 && (
                <span id="ra-key-blocked-message" className="ra-key-blocked-alert" role="alert">
                  Key field missing: {visibleMissing.map((field) => field.label).join(', ')}
                </span>
              )}
            </>
          ) : (
            <>
              <div className="ra-drawer__settled-state">{stateOf(draft).label}</div>
              {canRemoveSaved(draft, getUserRole()) && (
                <button
                  type="button"
                  className="ra-btn ra-btn--reject"
                  onClick={() => setRejectModalOpen(true)}
                  disabled={actionBusy}
                >
                  <XCircle size={16} />
                  Not a fill
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {rejectModalOpen && (
        <RejectReceiptModal
          draft={draft}
          isChat={isChat}
          isReady={isReady}
          busy={actionBusy}
          reason={rejectReason}
          setReason={setRejectReason}
          error={actionError}
          onClose={() => setRejectModalOpen(false)}
          onConfirm={handleReject}
        />
      )}
    </>
  );
};

export default ReceiptApprovalActions;

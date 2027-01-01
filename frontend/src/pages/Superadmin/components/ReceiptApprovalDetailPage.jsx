import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Fuel } from 'lucide-react';
import ReceiptApprovalActions from './receipts/ReceiptApprovalActions';
import ReceiptReviewBody from './receipts/ReceiptReviewBody';
import ReceiptStateTags from './receipts/ReceiptStateTags';
import { uploaderOf } from './receipts/chatDraft';
import { fmtDate, fmtRelativeTime } from './receipts/receiptFormat';
import { useReceiptReview } from './receipts/useReceiptReview';
import './ReceiptApproval.css';

/** One receipt on its own page: the same review as the drawer, with more room. */
const ReceiptApprovalDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isSuperadminRoute = useLocation().pathname.startsWith('/superadmin');
  const basePath = isSuperadminRoute ? '/superadmin/receipts' : '/approvals?type=whatsapp';
  const review = useReceiptReview(id);
  const { draft, loading, loadDraft, actionError } = review;

  return (
    <div className="ra-page">
      <button type="button" className="ra-back-link" onClick={() => navigate(basePath)}>
        <ArrowLeft size={16} />{' '}
        {isSuperadminRoute ? 'Back to WhatsApp Approvals' : 'Back to Approvals'}
      </button>

      {loading && (
        <div className="ra-state" style={{ minHeight: '400px' }}>
          <div className="ra-spinner" />
          <div className="ra-state__title" style={{ marginTop: 12 }}>
            Loading the receipt…
          </div>
        </div>
      )}

      {!loading && !draft && (
        <div className="ra-state" style={{ minHeight: '300px' }} role="alert">
          <AlertTriangle size={28} color="var(--amber-500, #F59E0B)" />
          <div className="ra-state__title">
            {actionError ? 'This receipt did not load' : 'Receipt not found'}
          </div>
          {actionError && (
            <>
              <p className="rv-quiet">{actionError}</p>
              <button type="button" className="ra-btn ra-btn--ghost" onClick={loadDraft}>
                Try again
              </button>
            </>
          )}
        </div>
      )}

      {!loading && draft && (
        <>
          <div className="ra-detail-header">
            <div className="ra-detail-header__left">
              <div className="ra-detail-header__icon">
                <Fuel size={22} />
              </div>
              <div>
                <div className="ra-detail-header__title-row">
                  <h1 className="ra-detail-header__title">
                    Fuel Receipt · {draft.vehicleId?.registrationNumber || draft.vehicleReg || '—'}
                  </h1>
                  <ReceiptStateTags draft={draft} />
                </div>
                <p className="ra-detail-header__subtitle">
                  Uploaded by <strong>{uploaderOf(draft)}</strong> on {fmtDate(draft.createdAt)} (
                  {fmtRelativeTime(draft.createdAt)})
                </p>
              </div>
            </div>
          </div>

          <ReceiptReviewBody key={draft._id} review={review} />
          {actionError && !review.actions.rejectModalOpen && (
            <div className="ra-alert ra-alert--error" role="alert">
              {actionError}
            </div>
          )}
          <ReceiptApprovalActions review={review} />
        </>
      )}
    </div>
  );
};

export default ReceiptApprovalDetailPage;

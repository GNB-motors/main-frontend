import {
  X,
  ArrowLeft,
  FileText,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  ExternalLink,
  Maximize2,
  Calendar,
  User,
  Hash,
  Truck,
  RefreshCw,
} from 'lucide-react';
import { DOC_COLS, paperStatus } from './vehicleDashboardLogic';
import { normalizeDocType } from './vehicleDocNormalization';
import PaperActions from '../../components/papers/PaperActions';
import { PaperFilesService } from '../../services/PaperFilesService';
import PaperCheckButton from './PaperCheckButton';
import PaperFullView from './PaperFullView';
import PaperDateField from '../Compliance/PaperDateField';

const TONE_ICON = {
  valid: CheckCircle2,
  expired: XCircle,
  critical: AlertTriangle,
  warning: AlertTriangle,
  pending: HelpCircle,
  missing: HelpCircle,
};

export default function VehicleDocumentDetail({
  selectedVehicle,
  selectedDocKey,
  fullDocs,
  loadingDocs,
  activeSide,
  setActiveSide,
  fullImageModal,
  setFullImageModal,
  onBackToOverview,
  onClose,
  onManageVehicle,
  onPaperChecked,
  onPaperDate,
}) {
  const docMeta = DOC_COLS.find((d) => d.key === selectedDocKey) || {
    key: selectedDocKey,
    label: selectedDocKey,
    fullLabel: selectedDocKey,
    short: selectedDocKey.slice(0, 3),
  };

  const docEntry = selectedVehicle.documents?.[selectedDocKey];

  // Find the full document from fetched list using canonical type matching
  const fullDoc = fullDocs.find(
    (d) => normalizeDocType(d.docType) === selectedDocKey || d.docType === selectedDocKey,
  );
  const files = fullDoc?.files?.length
    ? fullDoc.files
    : docEntry?.files?.length
      ? docEntry.files
      : docEntry?.publicUrl
        ? [{ side: 'SINGLE', publicUrl: docEntry.publicUrl, mimeType: 'image/jpeg' }]
        : [];
  const frontFile = files.find((f) => f.side === 'FRONT') || files[0];
  const backFile = files.find((f) => f.side === 'BACK') || files[1];
  const currentFile = activeSide === 'BACK' && backFile ? backFile : frontFile;

  const isPdf = Boolean(
    currentFile?.mimeType === 'application/pdf' ||
    currentFile?.publicUrl?.toLowerCase()?.includes('.pdf'),
  );

  const ocrFields = fullDoc?.ocr?.fields || docEntry?.ocr?.fields || {};

  const { label: statusLabel, tone } = paperStatus(docEntry);
  const StatusIcon = TONE_ICON[tone];
  const paperId = docEntry?.id || fullDoc?._id || null;
  const checkedText = docEntry?.isVerified
    ? 'Checked by a person'
    : docEntry?.readAutomatically
      ? 'Read automatically, not checked by a person'
      : 'Not checked by a person';

  return (
    <aside className="v-dash-panel" aria-label="Document detail panel">
      {/* Panel Header */}
      <div className="v-dash-panel-header">
        <button
          type="button"
          className="v-dash-back-btn"
          onClick={onBackToOverview}
          title="Back to all documents"
        >
          <ArrowLeft size={16} />
          <span>All Documents</span>
        </button>
        <button
          type="button"
          className="v-dash-close-btn"
          onClick={onClose}
          aria-label="Close panel"
        >
          <X size={18} />
        </button>
      </div>

      <div className="v-dash-panel-scroll">
        {/* Document Header Card */}
        <div className="v-dash-doc-detail-header">
          <div className="v-dash-doc-icon-badge v-dash-doc-icon-badge--lg">{docMeta.short}</div>
          <div className="v-dash-doc-header-info">
            <h2 className="v-dash-doc-title">{docMeta.fullLabel}</h2>
            <div className="v-dash-vehicle-reg-tag">
              <Truck size={13} />
              <span>{selectedVehicle.registrationNumber}</span>
            </div>
          </div>
        </div>

        {/* Status Banner */}
        <div
          className={`v-dash-status-pill-banner v-dash-status-pill--${tone === 'critical' ? 'warning' : tone}`}
        >
          <StatusIcon size={14} />
          <span className="v-dash-status-pill-text">{statusLabel}</span>
        </div>

        {/* Scanned Document Preview Card */}
        <div className="v-dash-doc-viewer-card" style={{ flexShrink: 0, width: '100%' }}>
          <div className="v-dash-viewer-head">
            <span className="v-dash-viewer-title">Scanned Document Photo</span>
            {files.length > 1 && (
              <div className="v-dash-side-tabs">
                <button
                  type="button"
                  className={`v-dash-side-tab ${activeSide === 'FRONT' ? 'v-dash-side-tab--active' : ''}`}
                  onClick={() => setActiveSide('FRONT')}
                >
                  Front
                </button>
                <button
                  type="button"
                  className={`v-dash-side-tab ${activeSide === 'BACK' ? 'v-dash-side-tab--active' : ''}`}
                  onClick={() => setActiveSide('BACK')}
                >
                  Back
                </button>
              </div>
            )}
          </div>

          <div
            className="v-dash-preview-frame"
            style={{ minHeight: 280, height: 280, flexShrink: 0 }}
          >
            {loadingDocs ? (
              <div className="v-dash-preview-loading">
                <RefreshCw size={24} className="v-dash-spinner" />
                <span>Loading scanned file preview…</span>
              </div>
            ) : currentFile?.publicUrl ? (
              <div
                className="v-dash-preview-img-wrap"
                style={{ minHeight: 280, height: 280, width: '100%' }}
                onClick={() => setFullImageModal(currentFile.publicUrl)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFullImageModal(currentFile.publicUrl);
                  }
                }}
                role="button"
                tabIndex={0}
                title="Click to view enlarged document"
              >
                {isPdf ? (
                  <iframe
                    src={`${currentFile.publicUrl}#toolbar=0`}
                    title={`${docMeta.fullLabel} - ${activeSide}`}
                    className="v-dash-preview-iframe"
                    style={{ width: '100%', height: 280, border: 'none' }}
                  />
                ) : (
                  <img
                    src={currentFile.publicUrl}
                    alt={`${docMeta.fullLabel} - ${activeSide}`}
                    className="v-dash-preview-img"
                    style={{ maxWidth: '100%', maxHeight: 260, objectFit: 'contain' }}
                  />
                )}
                <div className="v-dash-preview-overlay">
                  <button
                    type="button"
                    className="v-dash-overlay-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFullImageModal(currentFile.publicUrl);
                    }}
                    title="Enlarge photo"
                  >
                    <Maximize2 size={14} />
                    <span>Full View</span>
                  </button>
                  <a
                    href={currentFile.publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="v-dash-overlay-btn"
                    onClick={(e) => e.stopPropagation()}
                    title="Open in new window"
                  >
                    <ExternalLink size={14} />
                    <span>Open</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="v-dash-preview-empty">
                <UploadCloud size={32} className="v-dash-empty-icon" />
                <p className="v-dash-preview-empty-text">
                  {docEntry?.uploaded
                    ? 'Document record found. Scanned file preview is currently inaccessible or syncing with storage.'
                    : 'No scanned copy uploaded for this vehicle.'}
                </p>
                <button
                  type="button"
                  className="v-dash-action-btn v-dash-action-btn--primary"
                  onClick={() => onManageVehicle(selectedVehicle)}
                >
                  <UploadCloud size={14} />
                  <span>
                    {docEntry?.uploaded ? 'Replace / Upload File' : `Upload ${docMeta.short} Now`}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Document Dates & OCR Information */}
        <div className="v-dash-metadata-section" style={{ flexShrink: 0 }}>
          <h4 className="v-dash-section-subhead">Document details</h4>
          <div className="v-dash-metadata-grid">
            <div className="v-dash-meta-row">
              <span className="v-dash-meta-label">
                <FileText size={13} /> Document Name
              </span>
              <span className="v-dash-meta-value">
                {docEntry?.fileName || fullDoc?.fileName || docMeta.label}
              </span>
            </div>

            <div className="v-dash-meta-row">
              <span className="v-dash-meta-label">
                <Calendar size={13} /> Uploaded On
              </span>
              <span className="v-dash-meta-value">
                {docEntry?.uploadedAt || fullDoc?.uploadedAt
                  ? new Date(docEntry?.uploadedAt || fullDoc?.uploadedAt).toLocaleDateString(
                      'en-IN',
                      {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      },
                    )
                  : '—'}
              </span>
            </div>

            <div className="v-dash-meta-row">
              <span className="v-dash-meta-label">
                <CheckCircle2 size={13} /> Checked
              </span>
              <span className="v-dash-meta-value">{docEntry?.uploaded ? checkedText : '—'}</span>
            </div>
            <div className="v-dash-meta-row">
              <span className="v-dash-meta-label">
                <Calendar size={13} /> Expiry Date
              </span>
              <span className="v-dash-meta-value">
                <PaperDateField
                  vehicleId={selectedVehicle._id}
                  docType={selectedDocKey}
                  label={docMeta.label}
                  paper={docEntry}
                  onSaved={(saved) => onPaperDate?.(selectedDocKey, saved)}
                />
              </span>
            </div>

            <div className="v-dash-meta-row">
              <span className="v-dash-meta-label">
                <Calendar size={13} /> Issued On
              </span>
              <span className="v-dash-meta-value">
                {ocrFields.issueDate || ocrFields.registrationDate || 'No data found'}
              </span>
            </div>

            <div className="v-dash-meta-row">
              <span className="v-dash-meta-label">
                <User size={13} /> Owner Name
              </span>
              <span className="v-dash-meta-value">
                {ocrFields.ownerName || selectedVehicle.ownerName || '—'}
              </span>
            </div>

            <div className="v-dash-meta-row">
              <span className="v-dash-meta-label">
                <Hash size={13} /> Chassis Match
              </span>
              <span className="v-dash-meta-value v-dash-meta-mono">
                {ocrFields.chassisNumber || selectedVehicle.chassisNumber || '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Bar */}
        <div className="v-dash-detail-actions" style={{ flexShrink: 0 }}>
          {docEntry?.uploaded && paperId && (
            <>
              <PaperActions
                buttonClass="v-dash-action-btn v-dash-action-btn--secondary"
                getLink={() =>
                  PaperFilesService.vehiclePaperLink(selectedVehicle._id, paperId, {
                    side: currentFile?.side,
                  })
                }
              />
              <PaperCheckButton
                vehicleId={selectedVehicle._id}
                paper={{ id: paperId, isVerified: Boolean(docEntry?.isVerified) }}
                onChecked={(isVerified) => onPaperChecked?.(selectedDocKey, isVerified)}
              />
            </>
          )}
          <button
            type="button"
            className="v-dash-action-btn v-dash-action-btn--secondary"
            onClick={() => onManageVehicle(selectedVehicle)}
          >
            Update / Replace File
          </button>
          <button
            type="button"
            className="v-dash-action-btn v-dash-action-btn--ghost"
            onClick={onBackToOverview}
          >
            Back to Overview
          </button>
        </div>
      </div>

      {fullImageModal && (
        <PaperFullView url={fullImageModal} isPdf={isPdf} onClose={() => setFullImageModal(null)} />
      )}
    </aside>
  );
}

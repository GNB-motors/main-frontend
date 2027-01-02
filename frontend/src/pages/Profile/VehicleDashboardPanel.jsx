import React, { useState, useEffect } from 'react';
import { X, Copy, Check } from 'lucide-react';
import { DOC_COLS, formatDocumentExpiry, paperStatus } from './vehicleDashboardLogic';
import { VehicleService } from './VehicleService';
import './VehicleDashboardPage.css';
import VehicleDocumentDetail from './VehicleDocumentDetail.jsx';
import { TruckDriverCard, TruckStatusCard } from '../Compliance/TruckOverviewCards';
import { LICENCE_COL } from '../Compliance/truckStatus';
import logger from '../../utils/logger';

/**
 * The side panel of the Vehicles tab.
 *   1. Overview: is the truck OK, who drives it, and its 7 documents.
 *   2. Document detail: one document's photo, date, details and actions.
 */
export default function VehicleDashboardPanel({
  selectedVehicle,
  selectedDocKey,
  onSelectDoc,
  onBackToOverview,
  onClose,
  onManageVehicle,
  onPaperChecked,
  onPaperDate,
  withDrivers = false,
}) {
  const [activeSide, setActiveSide] = useState('FRONT'); // 'FRONT' | 'BACK'
  const [fullDocs, setFullDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [fullImageModal, setFullImageModal] = useState(null);
  const [copiedReg, setCopiedReg] = useState(false);

  // Fetch full vehicle documents (with presigned S3 URLs) whenever selected vehicle changes
  useEffect(() => {
    if (!selectedVehicle?._id) {
      setFullDocs([]);
      return;
    }
    let isCancelled = false;
    const fetchDocs = async () => {
      setLoadingDocs(true);
      try {
        const docs = await VehicleService.getVehicleDocuments(selectedVehicle._id);
        if (!isCancelled) {
          setFullDocs(Array.isArray(docs) ? docs : []);
        }
      } catch (err) {
        logger.warn('VehicleDashboardPanel', 'Could not fetch vehicle document details', err);
        if (!isCancelled) setFullDocs([]);
      } finally {
        if (!isCancelled) setLoadingDocs(false);
      }
    };
    fetchDocs();
    return () => {
      isCancelled = true;
    };
  }, [selectedVehicle?._id]);

  // Reset side tab when docKey changes
  useEffect(() => {
    setActiveSide('FRONT');
  }, [selectedDocKey]);

  const handleCopyReg = (text) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedReg(true);
    setTimeout(() => setCopiedReg(false), 2000);
  };

  // 2. DOCUMENT DETAIL MODE
  if (selectedDocKey) {
    return (
      <VehicleDocumentDetail
        selectedVehicle={selectedVehicle}
        selectedDocKey={selectedDocKey}
        fullDocs={fullDocs}
        loadingDocs={loadingDocs}
        activeSide={activeSide}
        setActiveSide={setActiveSide}
        fullImageModal={fullImageModal}
        setFullImageModal={setFullImageModal}
        onBackToOverview={onBackToOverview}
        onClose={onClose}
        onManageVehicle={onManageVehicle}
        onPaperChecked={onPaperChecked}
        onPaperDate={onPaperDate}
      />
    );
  }

  // 1. OVERVIEW MODE
  return (
    <aside className="v-dash-panel" aria-label="Vehicle overview panel">
      {/* Panel Header */}
      <div className="v-dash-panel-header">
        <h3 className="v-dash-panel-title">Truck compliance</h3>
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
        {/* Vehicle Registration Card */}
        <div className="v-dash-vehicle-header-card">
          <div className="v-dash-vehicle-main-row">
            <div className="v-dash-plate-box">
              <span className="v-dash-plate-ind">IND</span>
              <span className="v-dash-plate-num">{selectedVehicle.registrationNumber}</span>
              <button
                type="button"
                className="v-dash-copy-btn"
                onClick={() => handleCopyReg(selectedVehicle.registrationNumber)}
                title="Copy Registration Number"
              >
                {copiedReg ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
              </button>
            </div>
            <button
              type="button"
              className="v-dash-edit-link"
              onClick={() => onManageVehicle(selectedVehicle)}
            >
              Edit Vehicle &rarr;
            </button>
          </div>
          <div className="v-dash-vehicle-meta-sub">
            <span>
              {[selectedVehicle.manufacturer, selectedVehicle.model].filter(Boolean).join(' · ') ||
                'Commercial Vehicle'}
            </span>
            {selectedVehicle.chassisNumber && (
              <span className="v-dash-chassis-sub">Chassis: {selectedVehicle.chassisNumber}</span>
            )}
          </div>
        </div>

        <TruckStatusCard compliance={selectedVehicle.compliance} />
        {withDrivers && (
          <TruckDriverCard
            driver={selectedVehicle.driver}
            licence={selectedVehicle.documents?.[LICENCE_COL.key]}
          />
        )}

        {/* Vehicle Documents Grid Section */}
        <div className="v-dash-docs-section">
          <div className="v-dash-docs-section-head">
            <h4 className="v-dash-section-title">Vehicle Documents</h4>
            <span className="v-dash-docs-count-hint">Click any document to view photo</span>
          </div>

          <div className="v-dash-doc-cards-grid">
            {DOC_COLS.map(({ key, fullLabel, short }) => {
              const docEntry = selectedVehicle.documents?.[key];
              const { bucket, label: statusLabel, tone } = paperStatus(docEntry);
              const statusClass = `v-dash-card-status--${tone === 'critical' ? 'warning' : tone}`;
              const expiry = formatDocumentExpiry(docEntry?.expiryDate);
              const issuedText = expiry ? `Expires: ${expiry}` : 'No expiry date';

              return (
                <div
                  key={key}
                  className="v-dash-doc-card"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectDoc(key);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectDoc(key);
                    }
                  }}
                  title={`View ${fullLabel} for ${selectedVehicle.registrationNumber}`}
                >
                  <div className="v-dash-doc-card-top">
                    <div className={`v-dash-doc-icon-badge v-dash-doc-icon-badge--${bucket}`}>
                      {short}
                    </div>
                    <span className={`v-dash-card-status ${statusClass}`}>{statusLabel}</span>
                  </div>
                  <div className="v-dash-doc-card-title">{fullLabel}</div>
                  <div className="v-dash-doc-card-date">{issuedText}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}

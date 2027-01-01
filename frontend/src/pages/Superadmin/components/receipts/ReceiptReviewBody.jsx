import { useEffect, useId, useRef, useState } from 'react';
import ChatDraftEditor from './ChatDraftEditor';
import DraftVerdict from './DraftVerdict';
import DrawerDetailsPane from './DrawerDetailsPane';
import DrawerViewerPane from './DrawerViewerPane';
import FillComparison from './FillComparison';
import { isChatRow } from './chatDraft';
import { crossVerifyStation, evaluateOcrQuality, getOdometerMeta } from './receiptVerification';
import './receiptReview.css';

/** Keep the photo beside the review; each kind of evidence gets its own panel. */
const ReceiptReviewBody = ({ review }) => {
  const { draft, edits, setEdits, vehicles, vehiclesError, actionBusy, actions } = review;
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [activeTab, setActiveTab] = useState('bill');
  const [photoIndex, setPhotoIndex] = useState(0);
  const [section, setSection] = useState('overview');
  const panelId = useId();
  const overview = useRef(null);

  const isReady = draft.status === 'READY';
  const isChat = isChatRow(draft);
  const editable = isChat && isReady;
  const photos = Array.isArray(draft.photos) ? draft.photos : [];
  const slipUrl = activeTab === 'odometer' ? draft.odometerImageUrl : draft.fuelImageUrl;
  const missingKey = actions.visibleMissing?.[0]?.key;
  const shakeCount = actions.shakeCount;

  // The footer can ask for a missing field while another evidence tab is open.
  // Show its editor before focusing it; switching tabs never discards a draft.
  useEffect(() => {
    if (!missingKey || !editable) return undefined;
    setSection('overview');
    const timer = setTimeout(() => {
      const field = overview.current?.querySelector(`[data-key-field="${missingKey}"]`);
      field?.scrollIntoView?.({ block: 'nearest' });
      field?.querySelector('[role="combobox"], input, button')?.focus?.();
    }, 0);
    return () => clearTimeout(timer);
  }, [missingKey, shakeCount, editable]);

  const detailProps = {
    draft,
    edits,
    ocrEval: evaluateOcrQuality(draft),
    veh: draft.vehicleId?.registrationNumber || draft.vehicleReg || '—',
    odoMeta: getOdometerMeta(draft),
    stationInfo: crossVerifyStation(draft),
    onSetTime: actions.handleSetTime,
    timeBusy: actionBusy,
    showTimeBlock: isReady && !isChat,
    onSenderNamed: review.nameSender,
  };
  const tabs = [
    { key: 'overview', label: editable ? 'Review & edit' : 'Overview' },
    { key: 'details', label: 'Checks & details' },
  ];

  return (
    <div className="ra-drawer__split ra-review-workspace">
      <DrawerViewerPane
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        setZoom={setZoom}
        setRotation={setRotation}
        draft={draft}
        currentImg={photos.length ? photos[photoIndex]?.url : slipUrl}
        zoom={zoom}
        rotation={rotation}
        photos={photos}
        photoIndex={photoIndex}
        setPhotoIndex={setPhotoIndex}
      />
      <div className="ra-drawer__details-col ra-review-details">
        <DraftVerdict draft={draft} />
        <div className="ra-review-tabs" role="tablist" aria-label="Receipt details">
          {tabs.map((tab, index) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`${panelId}-${tab.key}-tab`}
              aria-controls={`${panelId}-${tab.key}`}
              aria-selected={section === tab.key}
              tabIndex={section === tab.key ? 0 : -1}
              onClick={() => setSection(tab.key)}
              onKeyDown={(event) => {
                const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
                const next =
                  event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                      ? tabs.length - 1
                      : step
                        ? (index + step + tabs.length) % tabs.length
                        : null;
                if (next == null) return;
                event.preventDefault();
                event.stopPropagation();
                setSection(tabs[next].key);
                event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[next].focus();
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div
          ref={overview}
          id={`${panelId}-overview`}
          className="ra-review-panel ra-review-overview"
          role="tabpanel"
          aria-labelledby={`${panelId}-overview-tab`}
          hidden={section !== 'overview'}
        >
          {editable ? (
            <ChatDraftEditor
              draft={draft}
              edits={edits}
              onChange={setEdits}
              vehicles={vehicles}
              vehiclesError={vehiclesError}
            />
          ) : (
            <DrawerDetailsPane {...detailProps} showSupportingDetails={false} />
          )}
          {isChat ? <FillComparison draft={draft} /> : null}
        </div>
        <div
          id={`${panelId}-details`}
          className="ra-review-panel ra-review-supporting"
          role="tabpanel"
          aria-labelledby={`${panelId}-details-tab`}
          hidden={section !== 'details'}
        >
          <DrawerDetailsPane {...detailProps} showFacts={editable} />
        </div>
      </div>
    </div>
  );
};

export default ReceiptReviewBody;

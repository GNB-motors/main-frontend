import { useState } from 'react';
import ChatDraftEditor from './ChatDraftEditor';
import DraftVerdict from './DraftVerdict';
import DrawerDetailsPane from './DrawerDetailsPane';
import DrawerViewerPane from './DrawerViewerPane';
import FillComparison from './FillComparison';
import { isChatRow } from './chatDraft';
import { crossVerifyStation, evaluateOcrQuality, getOdometerMeta } from './receiptVerification';
import './receiptReview.css';

/** The photos of a receipt next to everything we know about it. */
const ReceiptReviewBody = ({ review }) => {
  const { draft, edits, setEdits, vehicles, vehiclesError, actionBusy, actions } = review;
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [activeTab, setActiveTab] = useState('bill'); // 'bill' | 'odometer'
  const [photoIndex, setPhotoIndex] = useState(0);

  const isReady = draft.status === 'READY';
  const isChat = isChatRow(draft);
  const photos = Array.isArray(draft.photos) ? draft.photos : [];
  const slipUrl = activeTab === 'odometer' ? draft.odometerImageUrl : draft.fuelImageUrl;

  return (
    <div className="ra-drawer__split">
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

      <div className="ra-drawer__details-col">
        <DraftVerdict draft={draft} />
        {isChat && <FillComparison draft={draft} />}
        <DrawerDetailsPane
          draft={draft}
          edits={edits}
          ocrEval={evaluateOcrQuality(draft)}
          veh={draft.vehicleId?.registrationNumber || draft.vehicleReg || '—'}
          odoMeta={getOdometerMeta(draft)}
          stationInfo={crossVerifyStation(draft)}
          onSetTime={actions.handleSetTime}
          timeBusy={actionBusy}
          showTimeBlock={isReady && !isChat}
          onSenderNamed={review.nameSender}
        />
        {/* A form is shown only where its values can be saved. */}
        {isChat && isReady && (
          <ChatDraftEditor
            draft={draft}
            edits={edits}
            onChange={setEdits}
            vehicles={vehicles}
            vehiclesError={vehiclesError}
          />
        )}
      </div>
    </div>
  );
};

export default ReceiptReviewBody;

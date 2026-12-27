import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, ChevronDown, MessageCircle, PenLine, Plus } from 'lucide-react';
import { toast } from 'react-toastify';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import billPhotoService from '../../../services/billPhotoService';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import AddBillPhotoDialog from '../AddBillPhotoDialog';
import { createBillQueue } from '../billUploadQueue';
import { openDialog as openChatUpload } from '../chatUploadStore';

/**
 * The ways to add a fuel record. Two buttons say what they take: photos of
 * bills, or a WhatsApp chat. Typing a bill in is a link inside the photo
 * dialog. A phone has no room for two, so it keeps one button with a menu.
 */
export default function AddFuelRecord({ vehicles, vehiclesError, onRetryVehicles }) {
  const phone = useMediaQuery('(max-width: 600px)');
  const [menuOpen, setMenuOpen] = useState(false);
  const [photosOpen, setPhotosOpen] = useState(false);
  const [photosAvailable, setPhotosAvailable] = useState(true);
  const [uploads, setUploads] = useState([]);
  const queue = useRef(null);

  const photosUnavailable = () => {
    setPhotosAvailable(false);
    setPhotosOpen(false);
    toast.info('Bill photos are not switched on yet');
  };
  if (!queue.current)
    queue.current = createBillQueue({
      upload: (args) => billPhotoService.uploadBillCapture(args),
      onChange: setUploads,
      onUnavailable: photosUnavailable,
    });

  const choose = (open) => () => {
    setMenuOpen(false);
    open();
  };
  const primary = 'pshell-btn pshell-btn--primary';
  const byHand = (className) => (
    <Link to="/mileage-tracking/new" className={className} onClick={() => setMenuOpen(false)}>
      <PenLine size={16} strokeWidth={1.75} aria-hidden="true" /> Enter by hand
    </Link>
  );
  const photoButton = (className) => (
    <button type="button" className={className} onClick={choose(() => setPhotosOpen(true))}>
      <Camera size={16} strokeWidth={1.75} aria-hidden="true" /> Add bill photo
    </button>
  );
  const chatButton = (
    <button type="button" className="pshell-btn" onClick={choose(openChatUpload)}>
      <MessageCircle size={16} strokeWidth={1.75} aria-hidden="true" /> Upload WhatsApp chat
    </button>
  );

  return (
    <>
      {phone ? (
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverTrigger className={primary}>
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" /> Add fuel record
            <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
          </PopoverTrigger>
          <PopoverContent align="end" className="mhub-add-menu" aria-label="Add fuel record">
            {photosAvailable ? photoButton('pshell-btn') : null}
            {chatButton}
            {byHand('pshell-btn')}
          </PopoverContent>
        </Popover>
      ) : (
        <>
          {chatButton}
          {/* Without bill photos their dialog cannot open, so its link moves out here. */}
          {photosAvailable ? photoButton(primary) : byHand(primary)}
        </>
      )}
      <AddBillPhotoDialog
        open={photosOpen}
        onOpenChange={setPhotosOpen}
        rows={uploads}
        queue={queue.current}
        vehicles={vehicles}
        vehiclesError={vehiclesError}
        onRetryVehicles={onRetryVehicles}
        onUnavailable={photosUnavailable}
      />
    </>
  );
}

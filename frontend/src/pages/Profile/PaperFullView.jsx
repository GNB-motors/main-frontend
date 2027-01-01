import { X } from 'lucide-react';

/** One file on the whole screen. */
export default function PaperFullView({ url, isPdf, onClose }) {
  return (
    <div
      className="v-dash-image-modal-overlay"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
      role="presentation"
      tabIndex={-1}
    >
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- onClick only keeps clicks inside the dialog from reaching the backdrop's close; Escape is handled on the backdrop */}
      <div
        className="v-dash-image-modal-inner"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Document"
      >
        <button
          type="button"
          className="v-dash-image-modal-close"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={20} />
        </button>
        {isPdf ? (
          <iframe
            src={url}
            title="Enlarged PDF document"
            style={{ width: '85vw', height: '85vh', border: 'none', background: '#ffffff' }}
          />
        ) : (
          <img src={url} alt="Enlarged document scan" className="v-dash-image-modal-img" />
        )}
      </div>
    </div>
  );
}

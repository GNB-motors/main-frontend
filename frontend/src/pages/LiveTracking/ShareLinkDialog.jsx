import renderIconSvg from './renderIconSvg.jsx';
import copyText from './copyText.js';
import ActiveShareLinks from './ActiveShareLinks.jsx';
import { SHARE_CHOICES, TRAIL_MAX_HOURS } from './shareOptions.js';
import './ShareLinkDialog.css';

const LIFETIMES = [
  { days: 1, label: '24 hours' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
];

export default function ShareLinkDialog({
  shareDialog,
  setShareDialog,
  showToast,
  shareCreating,
  submitShareLink,
}) {
  const done = !!shareDialog.url;
  // A changed choice makes the last refusal out of date.
  const change = (patch) => setShareDialog((prev) => ({ ...prev, ...patch, error: '' }));

  return (
    <div className="sharedlg-scrim">
      <button
        type="button"
        className="sharedlg-scrimbtn"
        aria-label="Close share dialog"
        onClick={() => setShareDialog(null)}
      />
      <div className="sharedlg" role="dialog" aria-label="Share vehicle location">
        <div className="sharedlg-head">
          <div>
            <div className="sharedlg-title">Share location</div>
            <div className="sharedlg-sub">{shareDialog.plate} · anyone with the link</div>
          </div>
          <button
            type="button"
            className="sharedlg-x"
            aria-label="Close"
            onClick={() => setShareDialog(null)}
          >
            {renderIconSvg('x', 16)}
          </button>
        </div>

        <div className="sharedlg-field" role="radiogroup" aria-label="What to share">
          <span className="sharedlg-label">What to share</span>
          <div className="sharedlg-choices">
            {SHARE_CHOICES.map((choice) => (
              <label key={choice.key} className="sharedlg-choice">
                <input
                  type="radio"
                  name="share-what"
                  value={choice.key}
                  checked={shareDialog.show === choice.key}
                  disabled={done}
                  onChange={() => change({ show: choice.key })}
                />
                {choice.label}
              </label>
            ))}
          </div>
          {shareDialog.show === 'TRAIL' && (
            <>
              <div className="sharedlg-window">
                <label>
                  From
                  <input
                    type="datetime-local"
                    className="sharedlg-input"
                    value={shareDialog.from}
                    disabled={done}
                    onChange={(e) => change({ from: e.target.value })}
                  />
                </label>
                <label>
                  To
                  <input
                    type="datetime-local"
                    className="sharedlg-input"
                    value={shareDialog.to}
                    disabled={done}
                    onChange={(e) => change({ to: e.target.value })}
                  />
                </label>
              </div>
              <p className="sharedlg-note">
                Up to {TRAIL_MAX_HOURS} hours that are over. The viewer does not see where the truck
                is now.
              </p>
            </>
          )}
        </div>

        <div className="sharedlg-field">
          <span className="sharedlg-label">Link works for</span>
          <div className="sharedlg-opts">
            {LIFETIMES.map((o) => (
              <button
                key={o.days}
                type="button"
                aria-pressed={shareDialog.ttlDays === o.days}
                disabled={done}
                onClick={() => change({ ttlDays: o.days })}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        {done ? (
          <>
            <div className="sharedlg-result">
              <input
                className="sharedlg-url"
                aria-label="Shareable tracking link"
                readOnly
                value={shareDialog.url}
              />
              <button
                type="button"
                className="sharedlg-copy"
                onClick={() => {
                  copyText(shareDialog.url).then(
                    () => showToast('Link copied'),
                    () => showToast('Could not copy — select the link and copy it'),
                  );
                }}
              >
                {renderIconSvg('share', 15)}
                Copy
              </button>
            </div>
            {shareDialog.noTrailPoints && (
              <p className="sharedlg-note" role="status">
                The live location works. This truck sent no position in the last hours, so the trail
                is empty for now.
              </p>
            )}
          </>
        ) : (
          <button
            type="button"
            className="sharedlg-create"
            disabled={shareCreating}
            onClick={submitShareLink}
          >
            {shareCreating ? 'Creating…' : 'Create link'}
          </button>
        )}
        {shareDialog.error && (
          <p className="sharedlg-error" role="alert">
            {shareDialog.error}
          </p>
        )}

        <ActiveShareLinks
          plate={shareDialog.plate}
          createdUrl={shareDialog.url}
          showToast={showToast}
        />
      </div>
    </div>
  );
}

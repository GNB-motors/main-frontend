import { Inbox } from 'lucide-react';

const fills = (count) => `${count.toLocaleString('en-IN')} ${count === 1 ? 'fill' : 'fills'}`;

/**
 * An inbox with nothing in it, told as it is. An empty "Needs you" does not mean
 * that every fill was checked: most of them were saved without a person.
 */
const InboxEmpty = ({ view, counts, filtersOn, onResetFilters, onShowView }) => {
  if (filtersOn) {
    return (
      <div className="ra-state rv-empty">
        <div className="ra-state__icon">
          <Inbox size={26} />
        </div>
        <div className="ra-state__title">No receipts found</div>
        <p>No receipts matched your active filters. Try clearing some filters.</p>
        <button type="button" className="ra-btn ra-btn--ghost" onClick={onResetFilters}>
          Clear Filters
        </button>
      </div>
    );
  }

  const saved = view === 'READY' ? (counts?.AUTO_SAVED ?? 0) : 0;
  const unusual = counts?.AUTO_SAVED_UNUSUAL ?? 0;
  return (
    <div className="ra-state rv-empty">
      <div className="ra-state__icon">
        <Inbox size={26} />
      </div>
      <div className="ra-state__title">
        {view === 'READY' ? 'Nothing is waiting for you' : 'Nothing here yet'}
      </div>
      {saved > 0 ? (
        <>
          <p>
            {fills(saved)} {saved === 1 ? 'was' : 'were'} saved automatically, without a person
            checking.
            {unusual > 0 && ` ${unusual} of them ${unusual === 1 ? 'looks' : 'look'} unusual.`}
          </p>
          <div className="rv-empty__actions">
            {unusual > 0 && (
              <button
                type="button"
                className="ra-btn ra-btn--ghost"
                onClick={() => onShowView('AUTO', 'UNUSUAL')}
              >
                See the unusual ones
              </button>
            )}
            <button
              type="button"
              className="ra-btn ra-btn--ghost"
              onClick={() => onShowView('AUTO', 'ALL')}
            >
              See all saved automatically
            </button>
          </div>
        </>
      ) : (
        <p>
          {view === 'READY'
            ? 'New fuel bills that need you will show here.'
            : 'No fuel bills in this view.'}
        </p>
      )}
    </div>
  );
};

export default InboxEmpty;

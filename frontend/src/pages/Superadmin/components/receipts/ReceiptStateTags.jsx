import { detailsRead } from './receiptFlags';
import { stateOf } from './receiptState';

/** Where an open receipt stands, and how much of it was read. */
const ReceiptStateTags = ({ draft }) => {
  const state = stateOf(draft);
  const read = detailsRead(draft);
  return (
    <>
      <span className={`ra-badge ${state.badge}`}>
        <span className="ra-badge__dot" />
        {state.label}
      </span>
      <span className="rv-quiet">
        {read.found} of {read.of} details read
        {read.missing.length > 0 && ` · no ${read.missing.join(', ')}`}
      </span>
    </>
  );
};

export default ReceiptStateTags;

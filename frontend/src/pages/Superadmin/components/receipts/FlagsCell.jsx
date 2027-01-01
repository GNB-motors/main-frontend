import { AlertTriangle } from 'lucide-react';
import CellHint from '@/components/ui/CellHint';
import { detailsRead, flagsOf } from './receiptFlags';
import { checkFacts } from './receiptVerification';

/** What to look at on a receipt, on one line; the rest is in the tooltip. */
const FlagsCell = ({ row }) => {
  const flags = flagsOf(row);
  const read = detailsRead(row);
  const missing = read.missing.length ? `Not read: ${read.missing.join(', ')}.` : '';

  if (flags.length > 0) {
    const details = flags.map((flag) =>
      flag.detail ? `${flag.short}: ${flag.detail}` : `${flag.short}.`,
    );
    if (missing) details.push(missing);
    return (
      <CellHint
        label="To check"
        details={details}
        ariaLabel={`To check. ${details.join(' ')}`}
        className="rv-flag"
      >
        <AlertTriangle size={12} aria-hidden="true" />
        {flags[0].short}
        {flags.length > 1 && <span className="rv-flag__more">+{flags.length - 1}</span>}
      </CellHint>
    );
  }
  if (missing) {
    const count = `${read.found} of ${read.of} details read`;
    return (
      <CellHint
        label={count}
        details={[missing]}
        ariaLabel={`${count}. ${missing}`}
        className="rv-quiet"
      >
        {count}
      </CellHint>
    );
  }
  return (
    <span className="rv-quiet">{checkFacts(row).ran ? 'Nothing flagged' : 'Not checked'}</span>
  );
};

export default FlagsCell;

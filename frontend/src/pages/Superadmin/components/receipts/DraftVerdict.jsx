import { AlertTriangle } from 'lucide-react';
import { flagsOf } from './receiptFlags';
import { verdictOf } from './receiptState';
import { checkFacts } from './receiptVerification';

/** What the checks add when none of them failed. */
const quietLine = (checks) => {
  if (!checks.ran) return 'No checks were run on this receipt.';
  if (!checks.unknown) return 'Every check passed.';
  const count = checks.unknown === 1 ? '1 check' : `${checks.unknown} checks`;
  return `No check found a problem. ${count} could not be made.`;
};

/** The first thing to read: where the receipt stands, and what looks wrong. */
const DraftVerdict = ({ draft }) => {
  const flags = flagsOf(draft);
  return (
    <section
      className={`rv-verdict${flags.length ? ' rv-verdict--warn' : ''}`}
      aria-label="Where this receipt stands"
    >
      <strong>{verdictOf(draft)}</strong>
      {flags.length > 0 ? (
        <ul>
          {flags.map((flag) => (
            <li key={flag.key}>
              <AlertTriangle size={14} aria-hidden="true" />
              <span>
                <b>{flag.short}.</b> {flag.detail}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p>{quietLine(checkFacts(draft))}</p>
      )}
    </section>
  );
};

export default DraftVerdict;

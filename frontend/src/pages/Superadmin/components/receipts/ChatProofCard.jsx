// Proof from the chat: the message as it was sent, what we read from it, and
// what each photo showed. Read-only: nothing here changes a row or an approval.

import { formatIst } from '../../../../utils/redesign/format';
import { fmtLitres, hasNumber } from './receiptFormat';
import { photoReadsOf } from './comparisonRows';
import PhotoReading from './PhotoReading';
import ProofRow from './ProofRow';
import { senderOf } from './sender';

const fmtNumber = (value) => Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 });

const isPlainObject = (value) =>
  value != null && typeof value === 'object' && !Array.isArray(value);

const plainText = (value) => (typeof value === 'string' ? value.trim() : '');

/** "distilled water" out of "DISTILLED_WATER" or "distilled water". */
const prettyClaim = (value) => String(value).replace(/[_-]+/g, ' ').trim();

/** Any other fluid the message claims: `{ label, litres }`. */
const fluidClaimsOf = (claims) =>
  (Array.isArray(claims) ? claims : [])
    .map((claim) => {
      if (typeof claim === 'string') return { label: prettyClaim(claim), litres: null };
      if (!isPlainObject(claim)) return null;
      const label = claim.fluid || claim.name || claim.type || claim.claim || '';
      return {
        label: prettyClaim(label),
        litres: hasNumber(claim.litres) ? claim.litres : null,
      };
    })
    .filter((claim) => claim?.label);

const ChatProofCard = ({ draft }) => {
  const proof = draft?.chatProof;
  if (!isPlainObject(proof)) return null;

  // The person when we know them; the raw WhatsApp name stays in the tooltip.
  const person = senderOf(draft);
  const sentFrom = plainText(proof.sender);
  const sender = person.known ? person.name : sentFrom;
  const text = typeof proof.text === 'string' ? proof.text : '';
  const sentAt = proof.sentAt ? formatIst(proof.sentAt, { withDate: true }) : '';

  const textRead = isPlainObject(proof.textRead) ? proof.textRead : {};
  const claims = [
    ['Truck', plainText(textRead.truck)],
    ['Claim', hasNumber(textRead.litresClaim) && `Diesel ${fmtLitres(textRead.litresClaim)}`],
    ['Claim', hasNumber(textRead.defLitres) && `DEF / urea ${fmtLitres(textRead.defLitres)}`],
    ['Kilometres', hasNumber(textRead.km) && `${fmtNumber(textRead.km)} km`],
    ['Mileage', hasNumber(textRead.mileage) && fmtNumber(textRead.mileage)],
    ...fluidClaimsOf(textRead.fluidClaims).map((claim) => [
      'Also claimed',
      `${claim.label}${claim.litres != null ? ` ${fmtLitres(claim.litres)}` : ''}`,
    ]),
  ].filter(([, value]) => value);
  const notRead = [
    ...new Set((Array.isArray(textRead.notRead) ? textRead.notRead : []).map(plainText)),
  ].filter(Boolean);

  const photoReads = photoReadsOf(draft);

  return (
    <div className="ra-proof-card">
      <div className="ra-proof-card__title">Proof from the chat</div>

      {/* The message, word for word. */}
      <div className="ra-proof-section ra-proof-message">
        <div className="ra-proof-section__title">WhatsApp message</div>
        {sender || sentAt ? (
          <div className="ra-proof-meta">
            {sender ? (
              <div className="ra-proof-note" title={sentFrom}>
                From {sender}
              </div>
            ) : null}
            {sentAt ? <div className="ra-proof-note">Message sent: {sentAt}</div> : null}
          </div>
        ) : null}
        {text ? (
          <div className="ra-caption">{text}</div>
        ) : (
          <div className="ra-proof-muted">No message text was read from this chat.</div>
        )}
      </div>

      {/* What we understood of the message. */}
      <div className="ra-proof-section ra-proof-claims">
        <div className="ra-proof-section__title">What we read from the message</div>
        {claims.length > 0 ? (
          <div className="ra-proof-claim-grid">
            {claims.map(([label, value]) => (
              <ProofRow key={`${label} ${value}`} label={label} value={value} />
            ))}
          </div>
        ) : null}
        {notRead.length > 0 ? <div className="ra-proof-subtitle">Not understood</div> : null}
        {notRead.map((line) => (
          <div className="ra-proof-muted" key={line}>
            {line}
          </div>
        ))}
        {claims.length === 0 && notRead.length === 0 ? (
          <div className="ra-proof-muted">Nothing was read from this message.</div>
        ) : null}
      </div>

      {/* What each photo showed: one reading per photo, never mixed. */}
      <div className="ra-proof-section ra-proof-photos">
        <div className="ra-proof-section__title">What the photo showed</div>
        {photoReads.length > 0 ? (
          <div className="ra-proof-photo-grid">
            {photoReads.map((read) => (
              <PhotoReading key={read.photoId || read.kind || 'photo'} read={read} />
            ))}
          </div>
        ) : (
          <div className="ra-proof-muted">Photo details unavailable</div>
        )}
      </div>
    </div>
  );
};

export default ChatProofCard;

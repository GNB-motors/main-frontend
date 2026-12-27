import { useState } from 'react';
import { useMutation } from '../../../../hooks/useMutation';
import { ReceiptApprovalService } from '../ReceiptApprovalService';
import { isChatRow } from './chatDraft';
import { plainActionError } from './receiptActions';
import { senderOf } from './sender';

/**
 * "Uploaded by", and the place to say who a WhatsApp name is. Said once, it holds for every
 * fill of the same sender.
 */
export default function SenderField({ draft, onNamed }) {
  const [typed, setTyped] = useState(null); // null = not editing
  const { mutate, loading, error, reset } = useMutation((personName) =>
    ReceiptApprovalService.setDraftSender(draft._id, personName),
  );
  const { name, known, whatsappName, named } = senderOf(draft);
  // An employee found by phone number is named in Employees, not here.
  const canName = isChatRow(draft) && Boolean(onNamed && draft.senderPerson) && (named || !known);

  const close = () => {
    reset();
    setTyped(null);
  };
  const save = async (event) => {
    event.preventDefault();
    try {
      const saved = await mutate(typed.trim());
      setTyped(null);
      onNamed(saved?.senderPerson ?? null);
    } catch {
      // The message stays under the field, and so does what was typed.
    }
  };

  return (
    <div className="ra-prop">
      <span className="ra-prop__label">{known || !name ? 'Uploaded by' : 'WhatsApp sender'}</span>
      <span className="ra-prop__val" title={whatsappName ? `WhatsApp name: ${whatsappName}` : name}>
        {name || '—'}
      </span>
      {typed === null ? (
        canName && (
          <button type="button" className="rv-link" onClick={() => setTyped(named ? name : '')}>
            {named ? 'Change name' : 'Say who this is'}
          </button>
        )
      ) : (
        <form className="rv-sender" onSubmit={save}>
          <input
            type="text"
            value={typed}
            maxLength={80}
            aria-label="Name of this person"
            placeholder="Name of this person"
            onChange={(event) => setTyped(event.target.value)}
          />
          <button
            type="submit"
            className="ra-btn ra-btn--publish"
            disabled={loading || (!typed.trim() && !named)}
          >
            {loading ? 'Saving…' : 'Save'}
          </button>
          <button type="button" className="ra-btn ra-btn--clear" onClick={close}>
            Cancel
          </button>
          <span className="ra-prop__val ra-prop__val--muted">
            {named
              ? 'Used for all fills of this sender. Leave it empty to remove the name.'
              : 'Used for all fills of this sender.'}
          </span>
          {error && (
            <span className="rv-sender__error" role="alert">
              {plainActionError(error, 'The name was not saved. Please try again.')}
            </span>
          )}
        </form>
      )}
    </div>
  );
}

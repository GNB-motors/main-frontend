import { useId, useState } from 'react';
import { Pencil } from 'lucide-react';
import { toast } from 'react-toastify';
import { useMutation } from '@/hooks/useMutation';
import { ComplianceService } from '@/services/ComplianceService';
import { istDayString } from '@/utils/dateUtils';
import { formatDocumentExpiry } from '../Profile/vehicleDashboardLogic';

const SOURCE = { TYPED: 'typed by a person', PHOTO: 'read from the photo' };

/** The expiry date of one truck paper, which a person may type with or without a photo. */
export default function PaperDateField({ vehicleId, docType, label, paper, onSaved }) {
  const id = useId();
  const [draft, setDraft] = useState(null); // null = only showing the date
  const { mutate, loading } = useMutation((date) =>
    ComplianceService.savePaperDate(vehicleId, docType, date),
  );
  const shown = formatDocumentExpiry(paper?.expiryDate);

  const save = async (date) => {
    try {
      const saved = await mutate(date);
      if (!saved) return;
      setDraft(null);
      onSaved(saved);
    } catch (error) {
      toast.error(error?.message || 'This was not saved. Please try again.');
    }
  };

  if (draft === null) {
    return (
      <span className="v-dash-date">
        <span title={SOURCE[paper?.expirySource]}>{shown || 'Not known'}</span>
        <button
          type="button"
          className="v-dash-edit-link"
          onClick={() => setDraft(paper?.expiryDate ? istDayString(paper.expiryDate) : '')}
        >
          <Pencil size={12} aria-hidden="true" /> {shown ? 'Change' : 'Add date'}
        </button>
      </span>
    );
  }
  return (
    <form
      className="v-dash-field-form"
      onSubmit={(event) => {
        event.preventDefault();
        save(draft || null);
      }}
    >
      <label htmlFor={id} className="v-dash-field__label">
        {label} is valid till
      </label>
      <input
        id={id}
        type="date"
        aria-label={`${label} is valid till`}
        className="v-dash-field__input"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        disabled={loading}
      />
      <div className="v-dash-employee-paper__actions">
        <button
          type="submit"
          className="v-dash-action-btn v-dash-action-btn--primary"
          disabled={loading || (!draft && !paper?.expiryDate)}
        >
          {loading ? 'Saving…' : draft ? 'Save' : 'Clear the date'}
        </button>
        <button
          type="button"
          className="v-dash-action-btn v-dash-action-btn--ghost"
          onClick={() => setDraft(null)}
          disabled={loading}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

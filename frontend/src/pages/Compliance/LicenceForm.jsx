import { useState } from 'react';
import { toast } from 'react-toastify';
import { useApi } from '@/hooks/useApi';
import { useMutation } from '@/hooks/useMutation';
import { ComplianceService } from '@/services/ComplianceService';
import LicenceFields from './LicenceFields';
import { licenceChanges, toLicenceForm } from './licenceValues';

const CLASSES = {
  field: 'v-dash-field',
  label: 'v-dash-field__label',
  input: 'v-dash-field__input',
};

/**
 * Licence number, date of birth and expiry of one employee. The full number and the date of
 * birth are asked for only when somebody opens this form.
 */
export default function LicenceForm({ employeeId, onClose, onSaved }) {
  const [edited, setEdited] = useState({});
  const { data, loading, error, errorInfo, refetch } = useApi(
    (signal) => ComplianceService.getLicence(employeeId, { signal }),
    [employeeId],
  );
  const { mutate, loading: saving } = useMutation((changes) =>
    ComplianceService.saveLicence(employeeId, changes),
  );

  if (error) {
    return (
      <p className="v-dash-field__note" role="alert">
        {errorInfo.message}{' '}
        <button type="button" className="v-dash-edit-link" onClick={refetch}>
          Try again
        </button>
      </p>
    );
  }
  if (loading || !data) return <p className="v-dash-field__note">Loading the licence…</p>;

  const before = toLicenceForm(data);
  const value = { ...before, ...edited };
  const save = async (event) => {
    event.preventDefault();
    const changes = licenceChanges(before, value);
    if (!Object.keys(changes).length) {
      onClose();
      return;
    }
    try {
      if (!(await mutate(changes))) return;
      toast.success('Licence details saved');
      onSaved();
    } catch (error) {
      toast.error(error?.message || 'This was not saved. Please try again.');
    }
  };
  return (
    <form className="v-dash-field-form" onSubmit={save} aria-label="Licence details">
      <LicenceFields
        value={value}
        onChange={(field, next) => setEdited((current) => ({ ...current, [field]: next }))}
        disabled={saving}
        classes={CLASSES}
      />
      <p className="v-dash-field__note">
        Use the transport date of the licence. A truck may not be driven on the non-transport date.
      </p>
      <div className="v-dash-employee-paper__actions">
        <button
          type="submit"
          className="v-dash-action-btn v-dash-action-btn--primary"
          disabled={saving}
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          className="v-dash-action-btn v-dash-action-btn--ghost"
          onClick={onClose}
          disabled={saving}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

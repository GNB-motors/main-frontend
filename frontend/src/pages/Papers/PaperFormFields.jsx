import useCopy from '@/i18n/useCopy';
import { QTY_UNITS } from '../TripOps/TripDetail/loadForm';
import PAPERS_COPY from './copy';

/** The fields of one step's form (see paperActions.formDefaults). Times are typed in IST. */
export default function PaperFormFields({ form, values, onChange }) {
  const { t } = useCopy(PAPERS_COPY);
  const bind = (field) => ({
    id: `papers-${field}`,
    value: values[field],
    onChange: (event) => onChange(field, event.target.value),
  });

  if (form === 'reject') {
    return (
      <div className="tops-field">
        <label htmlFor="papers-reason">{t('reason')}</label>
        <textarea
          className="tops-textarea"
          rows={3}
          placeholder={t('reasonHint')}
          {...bind('reason')}
        />
      </div>
    );
  }
  if (form === 'extended') {
    return (
      <div className="tops-field">
        <label htmlFor="papers-newEnd">{t('newEnd')}</label>
        <input type="datetime-local" className="tops-input" {...bind('newEnd')} />
      </div>
    );
  }
  return (
    <div className="tops-form">
      <div className="tops-field tops-field--wide">
        <label htmlFor="papers-receivedAt">{t('receivedAt')}</label>
        <input type="datetime-local" className="tops-input" {...bind('receivedAt')} />
      </div>
      <div className="tops-field">
        <label htmlFor="papers-qty">{t('qty')}</label>
        <input inputMode="decimal" className="tops-input" {...bind('qty')} />
      </div>
      <div className="tops-field">
        <label htmlFor="papers-unit">{t('unit')}</label>
        <select className="tops-select" {...bind('unit')}>
          {QTY_UNITS.map((unit) => (
            <option key={unit} value={unit}>
              {unit}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

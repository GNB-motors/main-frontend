import { useState } from 'react';
import { Eye, Pencil, UserRound, X } from 'lucide-react';
import { toast } from 'react-toastify';
import PaperActions from '@/components/papers/PaperActions';
import { PaperFilesService } from '@/services/PaperFilesService';
import LicenceForm from '../Compliance/LicenceForm';
import { EMPLOYEE_PAPERS } from './employeePapers';
import PaperFullView from './PaperFullView';
import { formatDocumentExpiry, paperStatus } from './vehicleDashboardLogic';

const BUTTON = 'v-dash-action-btn v-dash-action-btn--secondary';

/** The papers of one employee. A file is only fetched when somebody asks to see it. */
export default function EmployeePapersPanel({ employee, onClose, onOpenProfile, onSaved }) {
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(false);

  if (!employee) {
    return (
      <aside className="v-dash-panel v-dash-panel--empty" aria-label="Employee documents panel">
        <UserRound size={28} aria-hidden="true" />
        <p>Choose an employee to see their documents.</p>
      </aside>
    );
  }

  const view = async (paper) => {
    try {
      setOpen(await PaperFilesService.employeePaperLink(paper.id, { inline: true }));
    } catch {
      toast.error('The document could not be opened. Please try again.');
    }
  };

  return (
    <aside className="v-dash-panel" aria-label="Employee documents panel">
      <div className="v-dash-panel-header">
        <h3 className="v-dash-panel-title">{employee.name}</h3>
        <button
          type="button"
          className="v-dash-close-btn"
          onClick={onClose}
          aria-label="Close panel"
        >
          <X size={18} />
        </button>
      </div>
      <div className="v-dash-panel-scroll">
        {EMPLOYEE_PAPERS.map(({ key, fullLabel }) => {
          const paper = employee.documents[key];
          const { label, tone } = paperStatus(paper);
          const isLicence = key === 'DRIVER_LICENSE';
          const expiry = formatDocumentExpiry(paper.expiryDate);
          const facts = [
            expiry && `Expires: ${expiry}`,
            paper.numberEnding && `Number ends in ${paper.numberEnding}`,
          ].filter(Boolean);
          return (
            <section key={key} className="v-dash-employee-paper" aria-label={fullLabel}>
              <div className="v-dash-doc-card-top">
                <span className="v-dash-doc-card-title">{fullLabel}</span>
                <span
                  className={`v-dash-card-status v-dash-card-status--${tone === 'critical' ? 'warning' : tone}`}
                >
                  {label}
                </span>
              </div>
              {facts.length > 0 && <p className="v-dash-doc-card-date">{facts.join(' · ')}</p>}
              {((paper.uploaded && paper.id) || (isLicence && !editing)) && (
                <div className="v-dash-employee-paper__actions">
                  {paper.uploaded && paper.id && (
                    <>
                      <button type="button" className={BUTTON} onClick={() => view(paper)}>
                        <Eye size={14} aria-hidden="true" />
                        <span>View</span>
                      </button>
                      <PaperActions
                        buttonClass={BUTTON}
                        getLink={() => PaperFilesService.employeePaperLink(paper.id)}
                      />
                    </>
                  )}
                  {isLicence && !editing && (
                    <button type="button" className={BUTTON} onClick={() => setEditing(true)}>
                      <Pencil size={14} aria-hidden="true" />
                      <span>Number and dates</span>
                    </button>
                  )}
                </div>
              )}
              {isLicence && editing && (
                <LicenceForm
                  employeeId={employee.id}
                  onClose={() => setEditing(false)}
                  onSaved={() => {
                    setEditing(false);
                    onSaved();
                  }}
                />
              )}
            </section>
          );
        })}
        <button
          type="button"
          className="v-dash-action-btn v-dash-action-btn--ghost"
          onClick={() => onOpenProfile(employee.id)}
        >
          Open employee
        </button>
      </div>
      {open && (
        <PaperFullView
          url={open.url}
          isPdf={open.mimeType === 'application/pdf' || /\.pdf$/i.test(open.fileName)}
          onClose={() => setOpen(null)}
        />
      )}
    </aside>
  );
}

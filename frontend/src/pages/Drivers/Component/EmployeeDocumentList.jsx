import PaperActions from '@/components/papers/PaperActions';
import { PaperFilesService } from '@/services/PaperFilesService';
import { EMPLOYEE_PAPERS } from '../../Profile/employeePapers';
import { formatIstDate, humanizeCode } from '@/utils/redesign/format';

const nameOf = (docType) =>
  EMPLOYEE_PAPERS.find((paper) => paper.key === docType)?.fullLabel ||
  humanizeCode(docType) ||
  'Document';

/** The papers of one employee: open, download or share each file. */
export default function EmployeeDocumentList({ documents }) {
  return (
    <ul className="pf-rows">
      {documents.map((doc) => {
        const id = doc._id || doc.id;
        return (
          <li key={id}>
            <strong>{nameOf(doc.docType)}</strong>
            <span className="dprof-doc-links">
              {doc.publicUrl && (
                <a className="pf-link" href={doc.publicUrl} target="_blank" rel="noreferrer">
                  Open →
                </a>
              )}
              <PaperActions
                buttonClass="dprof-doc-button"
                getLink={() => PaperFilesService.employeePaperLink(id)}
              />
            </span>
            {doc.expiryDate ? <small>Expires {formatIstDate(doc.expiryDate)}</small> : null}
          </li>
        );
      })}
    </ul>
  );
}

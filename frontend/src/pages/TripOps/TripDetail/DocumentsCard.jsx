import OpsCard from '../shared/OpsCard';
import OpsEmpty from '../shared/OpsEmpty';
import { day, tagText, words } from '../shared/opsFormat';
import { ocrText, phaseText } from './docText';
import '../shared/tripOps.css';

/**
 * The papers attached to one load, each with when it is dated against the
 * trip (before / during / after), how far its reading got and where it came
 * from. One action: add a paper.
 */
export default function DocumentsCard({ load, canEdit, onAdd }) {
  const docs = load?.docs || [];
  const add = canEdit ? (
    <button type="button" className="tops-link" onClick={onAdd}>
      Add paper →
    </button>
  ) : null;
  return (
    <OpsCard
      title="Papers on file"
      count={docs.length || null}
      actions={docs.length ? add : null}
      flush={docs.length > 0}
    >
      {docs.length ? (
        <div className="tops-table-wrap">
          <table className="tops-table">
            <thead>
              <tr>
                <th>Paper</th>
                <th>Number</th>
                <th>Dated</th>
                <th>Reading</th>
                <th>From</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((doc) => (
                <tr key={doc._id}>
                  <td title={tagText(doc.kind)}>
                    {doc.url ? (
                      <a href={doc.url} target="_blank" rel="noreferrer" className="tops-link">
                        {tagText(doc.kind) || 'Paper'}
                      </a>
                    ) : (
                      tagText(doc.kind) || 'Paper'
                    )}
                    {doc.uploadStatus === 'PENDING' ? (
                      <span className="tops-chip"> File not uploaded</span>
                    ) : null}
                  </td>
                  <td className="is-secondary">
                    {doc.number || <span className="tops-chip">No number</span>}
                  </td>
                  <td className="is-secondary">
                    {[day(doc.documentAt || doc.attachedAt), phaseText(doc.phase)]
                      .filter((t) => t && t !== '—')
                      .join(' · ') || '—'}
                  </td>
                  <td className="is-secondary">{ocrText(doc.ocr)}</td>
                  <td className="is-secondary">{words(doc.source) || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <OpsEmpty title="No papers on this load yet" action={add}>
          Add the e-way bill, LR, weighment slip or POD. A photo is enough; its fields are read for
          you to confirm.
        </OpsEmpty>
      )}
    </OpsCard>
  );
}

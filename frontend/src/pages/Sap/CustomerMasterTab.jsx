import { useRef, useState } from 'react';
import { toast } from 'react-toastify';
import useApi from '../../hooks/useApi';
import useMutation from '../../hooks/useMutation';
import EmptyState from '../../components/cluster/EmptyState';
import SapService from '../../services/SapService';
import SapRequestState from './SapRequestState';
import { canEditSap, sheetCsv } from './sapModel';
import { getUserRole } from '../../utils/session';
import { masterStatus } from './sapPerformanceModel';
import './Sap.css';

const STATUS_WORDS = {
  MATCHED: 'linked to a place',
  PARTIAL: 'partly linked',
  UNMAPPED: 'no place found',
  REJECTED: 'rejected — could not be read',
};

/**
 * The seam the SAP customer / plant / delivery-point master drops into.
 *
 * The owner has not sent the file (owner answer #6, 00_PLAN.md line 618), so
 * this tab is deliberately empty rather than populated with plausible-looking
 * customers. What it does is make the import safe the moment the file arrives:
 * a dry run parses the file and reports one verdict per row without writing
 * anything, and applying it links only the labels that already resolve to a
 * place this org has.
 *
 * Two things it will never do, and the copy below says so in the manager's
 * words rather than in ours: it never creates a place from a master row (a
 * label is not a location, and a guessed pin is how a lane gets compared
 * against the wrong journey), and it never applies the file's declared
 * ONE_WAY / ROUND_TRIP — the lane basis is decided from what the truck drove.
 */
export default function CustomerMasterTab() {
  const canEdit = canEditSap(getUserRole());
  const q = useApi((signal) => SapService.customerMaster({}, { signal }), []);
  const m = useMutation(SapService.importCustomerMaster);
  const fileInput = useRef(null);
  const [file, setFile] = useState(null);
  const [reading, setReading] = useState(false);
  const [preview, setPreview] = useState(null);
  const busy = reading || m.loading;

  const choose = async (f) => {
    setFile(null);
    setPreview(null);
    if (!f) return;
    setReading(true);
    try {
      const csv = await sheetCsv(f);
      if (csv.length > 900000)
        throw new Error('The file is too large. Choose a CSV under 900,000 characters.');
      setFile({ csv, name: f.name });
    } catch (err) {
      toast.error(err?.message || 'Could not read the file');
    } finally {
      setReading(false);
    }
  };

  const send = async (dryRun) => {
    if (!canEdit || busy || !file || (!dryRun && !preview)) return;
    try {
      const result = await m.mutate({ csv: file.csv, dryRun, sourceFile: file.name });
      if (dryRun) setPreview(result);
      else {
        toast.success(
          `Master imported — ${result.summary?.placesLinked ?? 0} place(s) now carry the customer link`,
        );
        setFile(null);
        setPreview(null);
        if (fileInput.current) fileInput.current.value = '';
        q.refetch();
      }
    } catch (err) {
      setPreview(null);
      toast.error(err?.message || 'Could not import the master');
    }
  };

  const status = masterStatus(q.data);

  return (
    <div className="sap-stack">
      <div className={status.tone === 'ok' ? 'sap-box' : 'sap-box sap-warn-box'}>
        <h3>{status.title}</h3>
        <p>{status.text}</p>
      </div>

      {canEdit && (
        <div className="sap-box">
          <h3>Import the customer master</h3>
          <p>
            A CSV or XLSX with a customer code, a plant and a delivery point per row. A bare “Plant”
            or “Delivery Point” column is read as a name, not a code. Preview first: a dry run reads
            the file, matches every label to a place this org already has, and writes nothing.
          </p>
          <label>
            Customer master file
            <input
              type="file"
              aria-label="Customer master file"
              ref={fileInput}
              accept=".csv,.xlsx"
              disabled={busy}
              onChange={(e) => choose(e.target.files?.[0])}
            />
          </label>
          <div className="sap-row">
            <button className="sap-btn" type="button" disabled={busy || !file} onClick={() => send(true)}>
              {busy ? 'Working…' : 'Preview rows'}
            </button>
            {preview && (
              <button
                className="sap-btn sap-btn--primary"
                type="button"
                disabled={busy || !file}
                onClick={() => send(false)}
              >
                Confirm import
              </button>
            )}
          </div>
          {file ? <p className="sap-muted">Ready: {file.name}</p> : null}
          {preview ? (
            <div className="sap-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Line</th>
                    <th>Customer</th>
                    <th>Plant</th>
                    <th>Delivery point</th>
                    <th>Says</th>
                    <th>Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r) => (
                    <tr key={r.line}>
                      <td className="num">{r.line}</td>
                      <td>
                        {r.customerName || '—'}
                        <div className="sap-muted">{r.customerCode || ''}</div>
                      </td>
                      <td>{r.plantLabel || '—'}</td>
                      <td>{r.pointLabel || '—'}</td>
                      <td className="sap-muted">
                        {r.declaredBasis ? `${r.declaredBasis} (not applied)` : '—'}
                      </td>
                      <td>
                        {STATUS_WORDS[r.status] || r.status || '—'}
                        {r.matched?.plant ? (
                          <div className="sap-muted">
                            plant via {r.matched.plant.via.replace(/_/g, ' ').toLowerCase()}
                          </div>
                        ) : null}
                        {r.matched?.deliveryPoint ? (
                          <div className="sap-muted">
                            point via {r.matched.deliveryPoint.via.replace(/_/g, ' ').toLowerCase()}
                          </div>
                        ) : null}
                        {(r.errors || []).map((e) => (
                          <div key={e} className="sap-error">
                            {e}
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="sap-muted">
                A row is linked only when both its plant and its delivery point resolve to a place the
                org already has. “Not applied” on the basis column is deliberate: the file’s claim is
                recorded, but the ONE_WAY / ROUND_TRIP basis is decided from what the truck actually
                drove, never from a spreadsheet.
              </p>
            </div>
          ) : null}
        </div>
      )}

      <SapRequestState query={q}>
        {q.data?.rows?.length ? (
          <div className="sap-scroll">
            <table>
              <thead>
                <tr>
                  <th>Line</th>
                  <th>Customer</th>
                  <th>Plant</th>
                  <th>Delivery point</th>
                  <th>Verdict</th>
                </tr>
              </thead>
              <tbody>
                {q.data.rows.map((r) => (
                  <tr key={r.line}>
                    <td className="num">{r.line}</td>
                    <td>
                      {r.customerName || '—'}
                      <div className="sap-muted">{r.customerCode || ''}</div>
                    </td>
                    <td>{r.plantLabel || '—'}</td>
                    <td>{r.pointLabel || '—'}</td>
                    <td>{STATUS_WORDS[r.status] || r.status || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No customer master imported yet"
            hint="Once BD’s customer / plant / delivery-point file is imported, every row and the verdict we gave it is listed here, newest run first. Rows are never deleted — a re-import supersedes the last one so the file’s history stays auditable."
          />
        )}
      </SapRequestState>
    </div>
  );
}
import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ComplianceService } from '@/services/ComplianceService';
import { changeText, downloadWorkbook, readWorkbook, SHEETS } from './complianceExcel';
import './ComplianceExcelDialog.css';

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 1000;

const WORDS = {
  vehicles: {
    title: 'Fill paper dates from Excel',
    about: 'Put the expiry dates of many trucks in one go.',
    send: ComplianceService.importVehicles,
  },
  drivers: {
    title: 'Fill licence details from Excel',
    about: 'Put the licence number, date of birth and expiry of many drivers in one go.',
    send: ComplianceService.importDrivers,
  },
};

const count = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

function Preview({ result }) {
  const rows = result.rows.filter((row) => row.status !== 'SAME');
  if (!rows.length) return null;
  return (
    <div className="cx-preview">
      <table>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">What happens</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row.id}-${index}`}>
              <td>{row.name || '—'}</td>
              <td>
                {row.errors.length > 0
                  ? row.errors.map((text) => (
                      <p key={text} className="cx-error">
                        {text}
                      </p>
                    ))
                  : row.changes.map((change) => <p key={change.field}>{changeText(change)}</p>)}
                {(row.warnings || []).map((text) => (
                  <p key={text} className="cx-warning">
                    {text}
                  </p>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Three steps: take the file made for this fleet, fill it, and look at what would change
 * before anything is saved.
 * @param {{kind: 'vehicles'|'drivers', rows: object[], onClose: Function, onSaved: Function}} props
 */
export default function ComplianceExcelDialog({ kind, rows, onClose, onSaved }) {
  const { title, about, send } = WORDS[kind];
  const { noun } = SHEETS[kind];
  const input = useRef(null);
  const [checked, setChecked] = useState(null); // { rows, result } after the dry run
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const attempt = async (work) => {
    setBusy(true);
    setProblem('');
    try {
      await work();
    } catch (error) {
      setProblem(error?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const check = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    attempt(async () => {
      setChecked(null);
      if (file.size > MAX_BYTES) throw new Error('Choose a file smaller than 10 MB.');
      const filled = await readWorkbook(kind, await file.arrayBuffer());
      if (filled.length > MAX_ROWS)
        throw new Error(`One file can carry ${MAX_ROWS} rows. Split it into smaller files.`);
      setChecked({ rows: filled, result: await send(filled, { dryRun: true }) });
    });
  };

  const save = () =>
    attempt(async () => {
      const result = await send(checked.rows, { dryRun: false });
      toast.success(`Saved for ${count(result.counts.change, noun)}`);
      onSaved();
      // Rows with a mistake stay on screen, so they can be corrected in the file.
      if (result.counts.error) setChecked({ rows: [], result, saved: true });
      else onClose();
    });

  const counts = checked?.result.counts;
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-w-2xl p-0">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{about}</DialogDescription>
        </DialogHeader>
        <div className="cx-body">
          <ol className="cx-steps">
            <li>
              <p>
                Download the file. It has one row for each {noun} ({rows.length}).
              </p>
              <button
                type="button"
                className="pshell-btn"
                disabled={busy || !rows.length}
                onClick={() => attempt(() => downloadWorkbook(kind, rows))}
              >
                <Download size={15} aria-hidden="true" /> Download Excel
              </button>
            </li>
            <li>
              <p>
                Fill it in or paste from your own Excel. Write dates as 31-12-2027. An empty cell
                changes nothing.
              </p>
            </li>
            <li>
              <p>Upload it. You see every change before it is saved.</p>
              <button
                type="button"
                className="pshell-btn"
                disabled={busy}
                onClick={() => input.current?.click()}
              >
                <Upload size={15} aria-hidden="true" /> {busy ? 'Please wait…' : 'Upload Excel'}
              </button>
              <input
                ref={input}
                type="file"
                accept=".xlsx,.xls"
                className="cx-file"
                aria-label="Filled Excel file"
                tabIndex={-1}
                onChange={check}
              />
            </li>
          </ol>
          {problem && (
            <p className="cx-error" role="alert">
              {problem}
            </p>
          )}
          {counts && (
            <p className="cx-summary" role="status">
              {checked.saved ? 'Saved' : 'Will change'}: {count(counts.change, noun)} · same as
              before: {counts.same} · with a mistake: {counts.error}
            </p>
          )}
          {checked && <Preview result={checked.result} />}
        </div>
        <DialogFooter>
          <button type="button" className="pshell-btn" onClick={onClose} disabled={busy}>
            {checked?.saved ? 'Close' : 'Cancel'}
          </button>
          {!checked?.saved && (
            <button
              type="button"
              className="pshell-btn pshell-btn--primary"
              onClick={save}
              disabled={busy || !counts?.change}
            >
              {counts?.change ? `Save ${count(counts.change, noun)}` : 'Save'}
            </button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

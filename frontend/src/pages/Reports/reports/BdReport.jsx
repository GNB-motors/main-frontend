import React, { useCallback, useEffect, useRef, useState } from 'react';
import DataTable from '../../../components/ui/DataTable';
import { BdReportService, BD_REPORT_MANAGER_ROLES } from '../../../services/BdReportService';
import { getOrgId, getUserRole } from '../../../utils/session';
import ReportFrame from './ReportFrame';
import { yesterdayIST } from './bdReportDays';
import './BdReport.css';
import '../../../components/ui/designScope.css';

export default function BdReport() {
  const [kind, setKind] = useState('OIL');
  const [day, setDay] = useState('');
  const [files, setFiles] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [building, setBuilding] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [revision, setRevision] = useState(0);
  const [org, setOrg] = useState(getOrgId);
  const sequence = useRef(0);
  const canBuild = BD_REPORT_MANAGER_ROLES.includes(getUserRole());
  useEffect(() => {
    const sync = () => setOrg(getOrgId());
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
    };
  }, []);
  const loadFiles = useCallback(
    async (selectedDay) => {
      const token = ++sequence.current;
      setLoading(true);
      setError(null);
      setReport(null);
      setFiles([]);
      try {
        const list = await BdReportService.list(kind);
        if (token !== sequence.current || org !== getOrgId()) return;
        const sorted = [...list].sort((a, b) => String(b.day).localeCompare(String(a.day)));
        setFiles(sorted);
        setDay(selectedDay || sorted[0]?.day || yesterdayIST());
      } catch (e) {
        if (token === sequence.current && org === getOrgId())
          setError(e.message || 'Could not load the report.');
      } finally {
        if (token === sequence.current) setLoading(false);
      }
    },
    [kind, org],
  );
  useEffect(() => {
    setDay('');
    loadFiles();
    return () => {
      sequence.current += 1;
    };
  }, [loadFiles]);
  const file = files.find((entry) => entry.day === day);
  const fileId = file?.id || file?._id;
  useEffect(() => {
    if (!fileId) {
      setReport(null);
      return undefined;
    }
    let active = true;
    setReport(null);
    setLoading(true);
    setError(null);
    BdReportService.rows(fileId)
      .then((data) => {
        if (active && org === getOrgId()) setReport(data);
      })
      .catch((e) => {
        if (active && org === getOrgId()) setError(e.message || 'Could not load the report.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fileId, org, revision]);
  const rebuild = async () => {
    const selectedDay = day;
    const selectedOrg = org;
    const token = sequence.current;
    setBuilding(true);
    setError(null);
    try {
      await BdReportService.build({ kind, day: selectedDay });
      if (selectedOrg === getOrgId() && token === sequence.current) {
        await loadFiles(selectedDay);
        setRevision((current) => current + 1);
      }
    } catch (e) {
      if (selectedOrg === getOrgId() && token === sequence.current)
        setError(e.message || 'Could not rebuild the report.');
    } finally {
      setBuilding(false);
    }
  };
  const download = async () => {
    setDownloading(true);
    setError(null);
    try {
      // The download is built at the click, so it holds every photo received so far.
      const built = canBuild ? await BdReportService.build({ kind, day }) : null;
      const id = built?.id || built?._id || fileId;
      const { blob, fileName } = await BdReportService.download(id, {
        fallbackName: built?.fileName || file?.fileName,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName || 'report.xlsx';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e.message || 'Could not download the report.');
    } finally {
      setDownloading(false);
    }
  };
  const rows = report?.rows || [];
  const columns = (report?.columns || []).map((column) => ({
    ...column,
    render: (row) => {
      const cell = row.cells?.[column.key];
      if (cell == null || cell === '') return '—';
      if (column.key === 'date') {
        const d = new Date(cell);
        return Number.isNaN(d.getTime())
          ? String(cell)
          : d.toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              timeZone: 'Asia/Kolkata',
            });
      }
      return typeof cell === 'number' ? cell.toLocaleString('en-IN') : String(cell);
    },
  }));
  columns.push({
    key: 'reason',
    label: 'Needs a look',
    render: (row) => row.reason || (row.flagged ? 'Please check' : '—'),
  });
  return (
    <ReportFrame
      className="ui-design bd-report"
      title="BD Oil & DEF Report"
      subtitle={
        report
          ? rows.length + ' rows · ' + rows.filter((row) => row.flagged).length + ' need a look'
          : null
      }
      filters={
        <div className="rpt-bar">
          <div className="rpt-bar-row">
            <div role="group" aria-label="Report kind">
              {['OIL', 'DEF'].map((entry) => (
                <button
                  type="button"
                  className="rpt-btn"
                  aria-pressed={kind === entry}
                  key={entry}
                  onClick={() => setKind(entry)}
                >
                  {entry === 'OIL' ? 'Oil' : 'DEF'}
                </button>
              ))}
            </div>
            <label className="rpt-field">
              Day
              <input
                type="date"
                aria-label="Day"
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
            </label>
          </div>
        </div>
      }
      actions={
        <>
          {canBuild && (
            <button type="button" className="rpt-btn" disabled={building || !day} onClick={rebuild}>
              {building ? 'Rebuilding…' : 'Rebuild'}
            </button>
          )}
          <button
            type="button"
            className="rpt-btn"
            disabled={(!fileId && !canBuild) || downloading || loading}
            onClick={download}
          >
            {downloading ? 'Downloading…' : 'Download'}
          </button>
        </>
      }
    >
      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        onRetry={() => loadFiles(day)}
        rowClassName={(row) => (row.flagged ? 'bd-report__flagged' : '')}
        emptyTitle={
          fileId ? 'No rows in this report' : 'No report for this day yet — press Rebuild'
        }
      />
    </ReportFrame>
  );
}

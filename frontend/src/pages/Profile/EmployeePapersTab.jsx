import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileSpreadsheet } from 'lucide-react';
import DataTable from '@/components/ui/DataTable';
import FilterBar from '@/components/ui/FilterBar';
import PageShell from '@/components/ui/PageShell';
import { useApi } from '@/hooks/useApi';
import useUrlFilter from '@/hooks/useUrlFilter';
import { PaperFilesService } from '@/services/PaperFilesService';
import ComplianceExcelDialog from '../Compliance/ComplianceExcelDialog';
import EmployeePapersPanel from './EmployeePapersPanel';
import PaperDocSelect from './PaperDocSelect';
import { DocBadge } from './vehicleDashboardCells';
import { EMPLOYEE_PAPERS, searchEmployees, toEmployeeRow } from './employeePapers';
import { matchesPaperFilter, paperChips, paperFilterValue, parsePaperFilter } from './paperFilter';
import './VehiclesPage.css';
import './VehicleDashboardPage.css';

const OPTIONS = { cols: EMPLOYEE_PAPERS };

/**
 * The Employees tab of the Compliance page: licence, Aadhaar and PAN of every employee, who
 * has them, what expires, what is missing. `?employee=<id>` opens one of them.
 */
export default function EmployeePapersTab({ tabs = null }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [params] = useSearchParams();
  const [selectedId, setSelectedId] = useState(params.get('employee'));
  const [excelOpen, setExcelOpen] = useState(false);
  const [docFilter, setDocFilter] = useUrlFilter('docFilter', 'ALL');
  const { data, loading, error, refetch } = useApi(
    (signal) => PaperFilesService.listEmployeePapers({ signal }),
    [],
  );

  const rows = useMemo(() => (data?.data || []).map(toEmployeeRow), [data]);
  // The Excel file is about licences, so it lists the people who need one.
  const withLicence = useMemo(
    () => rows.filter((row) => !row.documents.DRIVER_LICENSE.notNeeded),
    [rows],
  );
  const found = useMemo(() => searchEmployees(rows, search), [rows, search]);
  const filter = useMemo(() => parsePaperFilter(docFilter), [docFilter]);
  const shown = useMemo(
    () => found.filter((row) => matchesPaperFilter(row, filter, OPTIONS)),
    [found, filter],
  );
  const chips = useMemo(() => paperChips(found, filter.doc, OPTIONS), [found, filter]);
  const selected = shown.find((row) => row.id === selectedId) || null;

  const columns = useMemo(
    () => [
      {
        key: 'name',
        label: 'Employee',
        render: (row) => (
          <span
            className="v-dash-employee"
            title={[row.name, row.branchName].filter(Boolean).join(' · ')}
          >
            {row.name}
          </span>
        ),
      },
      ...EMPLOYEE_PAPERS.map(({ key, label }) => ({
        key,
        label,
        render: (row) => (
          <DocBadge docEntry={row.documents[key]} onClick={() => setSelectedId(row.id)} />
        ),
      })),
    ],
    [],
  );

  const total = data?.meta?.total ?? rows.length;
  return (
    <div className="vehicles-page-container v-dash-page">
      <div
        className="vehicles-content-wrapper"
        style={{ paddingBottom: 48, alignItems: 'stretch' }}
      >
        <PageShell
          title="Compliance"
          subtitle="Licence, Aadhaar and PAN of your employees."
          actions={
            <div className="v-dash-header-tools" aria-busy={loading}>
              <PaperDocSelect
                cols={EMPLOYEE_PAPERS}
                value={docFilter}
                onChange={setDocFilter}
                shown={shown.length}
                total={rows.length}
              />
              <FilterBar
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search employee"
              />
              <button
                type="button"
                className="pshell-btn"
                onClick={() => setExcelOpen(true)}
                disabled={!withLicence.length}
              >
                <FileSpreadsheet size={15} aria-hidden="true" /> Fill from Excel
              </button>
            </div>
          }
          filters={
            <>
              {tabs}
              <FilterBar
                chips={data ? chips : []}
                selectedKeys={[filter.state]}
                onToggleChip={(state) => setDocFilter(paperFilterValue({ ...filter, state }))}
              />
            </>
          }
          footer={
            total > rows.length && rows.length > 0
              ? `Only the first ${rows.length} of ${total} employees are listed.`
              : null
          }
        >
          <div className="v-dash-split-container">
            <div className="v-dash-main-pane">
              <DataTable
                columns={columns}
                rows={shown}
                rowKey={(row) => row.id}
                loading={loading && !data}
                error={data ? null : error}
                onRetry={refetch}
                showing={shown.length}
                total={rows.length}
                onRowClick={(row) => setSelectedId(row.id)}
                rowClassName={(row) => (row.id === selectedId ? 'v-dash-row--selected' : '')}
                emptyTitle={
                  rows.length ? 'No employee matches this filter' : 'No employees added yet'
                }
              />
            </div>
            <div className="v-dash-side-panel-wrap">
              <EmployeePapersPanel
                key={selected?.id || 'empty'}
                employee={selected}
                onClose={() => setSelectedId(null)}
                onOpenProfile={(id) => navigate(`/drivers/${encodeURIComponent(id)}`)}
                onSaved={refetch}
              />
            </div>
          </div>
          {excelOpen && (
            <ComplianceExcelDialog
              kind="drivers"
              rows={withLicence}
              onClose={() => setExcelOpen(false)}
              onSaved={refetch}
            />
          )}
        </PageShell>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import useUrlFilter from '@/hooks/useUrlFilter';
import { toast } from 'react-toastify';
import { FileSpreadsheet } from 'lucide-react';
import { ComplianceService } from '@/services/ComplianceService';
import ComplianceExcelDialog from '../Compliance/ComplianceExcelDialog';
import { LICENCE_COL, toTruckRows } from '../Compliance/truckStatus';
import { VehicleService } from './VehicleService.js';
import PageShell from '../../components/ui/PageShell';
import FilterBar from '../../components/ui/FilterBar';
import DataTable from '../../components/ui/DataTable';
import { computeVehicleDashboardKpis, DOC_COLS } from './vehicleDashboardLogic';
import {
  matchesPaperFilter,
  paperChips,
  paperFilterValue,
  parsePaperFilter,
  vehicleStates,
} from './paperFilter';
import { LegendDot } from './vehicleDashboardCells';
import { normalizeVehicleDashboardRow } from './vehicleDocNormalization';
import PaperDocSelect from './PaperDocSelect.jsx';
import VehicleDashboardKpis from './VehicleDashboardKpis.jsx';
import { buildVehicleDashboardColumns } from './vehicleDashboardColumns';
import VehicleDashboardPanel from './VehicleDashboardPanel';
import './VehiclesPage.css';
import './VehicleDashboardPage.css';

/**
 * The Vehicles tab of the Compliance page.
 * `tabs`: the Vehicles | Employees switch, when this person may see both.
 * `withDrivers`: this person may see employees, so each truck shows its driver and licence.
 */
const VehicleDashboardPage = ({ tabs = null, withDrivers = false }) => {
  const navigate = useNavigate();
  const [fleet, setFleet] = useState([]);
  const [links, setLinks] = useState(null); // driver of each truck; null = could not be loaded
  const [excelOpen, setExcelOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  // Selected vehicle & doc for WheelsEye-style right side panel
  const [selectedId, setSelectedId] = useState(null);
  const [selectedDocKey, setSelectedDocKey] = useState(null);
  const [docFilter, setDocFilter] = useUrlFilter('docFilter', 'ALL');
  const [params] = useSearchParams();
  const changeDocFilter = (value) => setDocFilter(value, { from: null, to: null });
  const showAllVehicles = () => {
    setSearch('');
    changeDocFilter('ALL');
  };
  const expiryFrom = params.get('from');
  const expiryTo = params.get('to');

  // Track in-flight request so a stale fetch can't overwrite a fresher one
  const requestIdRef = useRef(0);

  const load = useCallback(
    async (signal) => {
      const myId = ++requestIdRef.current;
      const isStale = () => myId !== requestIdRef.current || signal?.aborted;
      setLoading(true);
      // The trucks are still worth showing when their drivers do not load.
      const loadLinks = async () => {
        if (!withDrivers) return null;
        try {
          return await ComplianceService.listTruckDrivers({ signal });
        } catch {
          if (!isStale()) toast.error('The drivers and their licences could not be loaded.');
          return null;
        }
      };
      try {
        const [data, drivers] = await Promise.all([
          VehicleService.getFleetDashboard({ signal }),
          loadLinks(),
        ]);
        if (isStale()) return;
        setFleet((Array.isArray(data) ? data : []).map(normalizeVehicleDashboardRow));
        setLinks(drivers);
      } catch (err) {
        if (isStale()) return;
        toast.error(err?.message || 'The trucks could not be loaded.');
      } finally {
        if (myId === requestIdRef.current) setLoading(false);
      }
    },
    [withDrivers],
  );

  // The dashboard returns the whole scoped fleet. Search and compliance filters
  // share that snapshot, so clearing a search cannot retain a server-filtered subset.
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    setSelectedId(null);
    setSelectedDocKey(null);
  }, [search, docFilter, expiryFrom, expiryTo]);

  const cols = useMemo(() => (withDrivers ? [LICENCE_COL, ...DOC_COLS] : DOC_COLS), [withDrivers]);
  const rows = useMemo(
    () => toTruckRows(fleet, { links, withDrivers }),
    [fleet, links, withDrivers],
  );
  const selectedVehicle = rows.find((row) => row._id === selectedId) || null;
  const kpis = useMemo(
    () => ({
      ...computeVehicleDashboardKpis(rows, new Date(), cols),
      ok: rows.filter((row) => row.compliance.key === 'OK').length,
    }),
    [rows, cols],
  );

  // Search first, then the filter: the number on a chip is the number of rows it lists.
  const found = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.registrationNumber, row.chassisNumber].some((value) =>
        String(value || '')
          .toLowerCase()
          .includes(term),
      ),
    );
  }, [rows, search]);
  const filter = useMemo(() => parsePaperFilter(docFilter), [docFilter]);
  const options = useMemo(
    () => ({
      cols,
      range: { from: expiryFrom, to: expiryTo },
      states: vehicleStates(withDrivers),
    }),
    [cols, expiryFrom, expiryTo, withDrivers],
  );
  const displayRows = useMemo(
    () => found.filter((row) => matchesPaperFilter(row, filter, options)),
    [found, filter, options],
  );
  const chips = useMemo(() => paperChips(found, filter.doc, options), [found, filter, options]);

  // What was saved is put on the row, without loading the fleet again.
  const patchPaper = (docKey, facts) =>
    setFleet((current) =>
      current.map((row) =>
        row._id === selectedId
          ? {
              ...row,
              documents: { ...row.documents, [docKey]: { ...row.documents[docKey], ...facts } },
            }
          : row,
      ),
    );
  const markPaperChecked = (docKey, isVerified) => patchPaper(docKey, { isVerified });
  const showPaperDate = (docKey, { id, hasPhoto, expiryDate, expirySource }) =>
    patchPaper(docKey, { id, uploaded: Boolean(hasPhoto), expiryDate, expirySource });

  const goEdit = useCallback(
    (row) =>
      navigate('/vehicles/add', {
        state: {
          editingVehicle: {
            id: row._id,
            _id: row._id,
            registrationNumber: row.registrationNumber,
            chassisNumber: row.chassisNumber,
            model: row.model,
          },
        },
      }),
    [navigate],
  );

  const handleSelectVehicle = (row) => {
    setSelectedId(row._id);
    setSelectedDocKey(null);
  };

  const handleSelectDoc = (row, docKey) => {
    setSelectedId(row._id);
    setSelectedDocKey(docKey);
  };

  const handleClosePanel = () => {
    setSelectedId(null);
    setSelectedDocKey(null);
  };

  const columns = useMemo(
    () =>
      buildVehicleDashboardColumns({
        onSelectVehicle: handleSelectVehicle,
        onSelectDoc: handleSelectDoc,
        selectedVehicleId: selectedId,
        selectedDocKey,
        withDrivers,
      }),
    [selectedId, selectedDocKey, withDrivers],
  );

  return (
    <div className="vehicles-page-container v-dash-page">
      <div
        className="vehicles-content-wrapper"
        style={{ paddingBottom: 48, alignItems: 'stretch' }}
      >
        <PageShell
          title="Compliance"
          subtitle={
            withDrivers
              ? 'Which trucks are OK to run: their papers and the licence of the driver.'
              : 'Which trucks are OK to run, going by their papers.'
          }
          actions={
            <div className="v-dash-header-tools" aria-busy={loading}>
              <PaperDocSelect
                cols={cols}
                value={docFilter}
                onChange={changeDocFilter}
                shown={displayRows.length}
                total={rows.length}
              />
              <FilterBar
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search vehicle"
              />
              <button
                type="button"
                className="pshell-btn"
                onClick={() => setExcelOpen(true)}
                disabled={!rows.length}
              >
                <FileSpreadsheet size={15} aria-hidden="true" /> Fill from Excel
              </button>
            </div>
          }
          filters={
            <>
              {tabs}
              <FilterBar
                chips={chips}
                selectedKeys={[filter.state]}
                onToggleChip={(state) => changeDocFilter(paperFilterValue({ ...filter, state }))}
              />
            </>
          }
        >
          {/* Metric Summary Cards */}
          <VehicleDashboardKpis kpis={kpis} docFilter={docFilter} setDocFilter={changeDocFilter} />

          {/* WheelsEye-Inspired Split Layout Container */}
          <div className="v-dash-split-container">
            {/* Left Main Table Pane */}
            <div className="v-dash-main-pane">
              <DataTable
                columns={columns}
                rows={displayRows}
                rowKey={(row) => row._id}
                loading={loading}
                showing={displayRows.length}
                total={rows.length}
                onRowClick={handleSelectVehicle}
                rowClassName={(row) =>
                  row._id === selectedVehicle?._id ? 'v-dash-row--selected' : ''
                }
                emptyTitle={
                  docFilter !== 'ALL'
                    ? 'No vehicles matching selected document filter'
                    : 'No vehicles found'
                }
                emptyAction={
                  docFilter !== 'ALL' || search.trim() ? (
                    <button
                      type="button"
                      onClick={showAllVehicles}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#2563eb',
                        cursor: 'pointer',
                        textDecoration: 'underline',
                        fontWeight: 600,
                      }}
                    >
                      Show all vehicles
                    </button>
                  ) : (
                    <button
                      onClick={() => navigate('/vehicles/add')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#2563eb',
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      Add one
                    </button>
                  )
                }
              />
            </div>

            {/* The table has many columns, so the panel takes room only for a chosen truck. */}
            {selectedVehicle && (
              <div className="v-dash-side-panel-wrap">
                <VehicleDashboardPanel
                  key={selectedVehicle._id}
                  selectedVehicle={selectedVehicle}
                  selectedDocKey={selectedDocKey}
                  onSelectDoc={(docKey) => setSelectedDocKey(docKey)}
                  onBackToOverview={() => setSelectedDocKey(null)}
                  onClose={handleClosePanel}
                  onManageVehicle={goEdit}
                  onPaperChecked={markPaperChecked}
                  onPaperDate={showPaperDate}
                  withDrivers={withDrivers}
                />
              </div>
            )}
          </div>

          {/* Full-Width Color-Coding Legend Spanning Bottom */}
          <div className="v-dash-legend-bar">
            <LegendDot color="#16a34a" label=">30 days" />
            <LegendDot color="#f59e0b" label="15-30 days" />
            <LegendDot color="#dc2626" label="<15 days or expired" />
            <LegendDot color="#94a3b8" label="Missing or date not known" />
          </div>

          {excelOpen && (
            <ComplianceExcelDialog
              kind="vehicles"
              rows={rows}
              onClose={() => setExcelOpen(false)}
              onSaved={load}
            />
          )}
        </PageShell>
      </div>
    </div>
  );
};

export default VehicleDashboardPage;

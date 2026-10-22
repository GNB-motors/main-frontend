import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
// Profile context removed - vehicles page should render independently
import { getThemeCSS } from '../../utils/colorTheme.js';
import './ProfilePage.css';
import './VehiclesPage.css';

// Import assets and icons
import { Plus, Upload } from 'lucide-react';
import NewButton from '@/components/ui/NewButton';
import PageShell from '../../components/ui/PageShell';
import FilterBar from '../../components/ui/FilterBar';
import DataTable from '../../components/ui/DataTable';
import ExportButton from '../../components/ui/ExportButton';

// Import the services
import { VehicleService } from './VehicleService.js';
import { listAccounts } from './FleetEdgeAccountService.js';
import { getToken, getProfileField } from '../../utils/session.js';
import { DeleteVehicleModal } from './VehicleModals.jsx';
import BulkUploadVehiclesPanel from './BulkUploadVehiclesPanel.jsx';
import VehiclesPagination from './VehiclesPagination.jsx';
import { useVehicleColumns } from './useVehicleColumns.jsx';
import {
  normalizeVehicle,
  buildAccountMap,
  VEHICLE_EXPORT_COLUMNS,
  mapVehicleForExport,
  vehicleExportMeta,
  vehicleNeedsRelink,
} from './vehicleList.js';
import { useFleetLink } from '../../contexts/fleetLinkContext';
import { vehiclesNeedingAction } from '../../lib/fleetLink';
import logger from '../../utils/logger';
import useVehicleManufacturers from './useVehicleManufacturers.js';

const VehiclesPage = () => {
  const navigate = useNavigate();
  // Try to read business ref id from session storage as a fallback when profile context is absent
  const businessRefId = getProfileField('business_ref_id') || null;
  const [vehicles, setVehicles] = useState([]);
  const [isLoadingVehicles, setIsLoadingVehicles] = useState(true);
  const [vehicleError, setVehicleError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingVehicle, setDeletingVehicle] = useState(null);
  const [searchVehicleNo, setSearchVehicleNo] = useState('');
  const [manufacturerFilter, setManufacturerFilter] = useState('');
  const { manufacturers, metadataError, retryMetadata } = useVehicleManufacturers();
  const [themeColors, setThemeColors] = useState(getThemeCSS());
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalVehicles, setTotalVehicles] = useState(0);
  const [fleetEdgeAccounts, setFleetEdgeAccounts] = useState([]);
  const [showBulkPanel, setShowBulkPanel] = useState(false);

  // Update theme colors when component mounts
  useEffect(() => {
    setThemeColors(getThemeCSS());
  }, []);

  // Remove global page-content padding only for this page
  useEffect(() => {
    const pageContentEl = document.querySelector('.page-content');
    if (pageContentEl) {
      pageContentEl.classList.add('no-padding');
    }
    return () => {
      if (pageContentEl) {
        pageContentEl.classList.remove('no-padding');
      }
    };
  }, []);

  // --- Fetch Vehicles ---
  useEffect(() => {
    const controller = new AbortController();
    const fetchVehicles = async () => {
      setIsLoadingVehicles(true);
      setVehicleError(null);
      try {
        const result = await VehicleService.getAllVehicles(
          businessRefId,
          currentPage,
          itemsPerPage,
          { signal: controller.signal, manufacturer: manufacturerFilter, search: searchVehicleNo },
        );
        if (controller.signal.aborted) return;
        // Normalize API vehicle shape (camelCase) to UI expected snake_case
        const normalized = (result.data || []).map(normalizeVehicle);

        // Paint the table first. The FleetEdge-account column is a lookup label,
        // not a reason to hold the fleet list: awaiting it before setVehicles
        // meant one slow (or failing) accounts call delayed every row on screen,
        // and the empty state read as "no vehicles" rather than "no accounts".
        setVehicles(normalized);
        setTotalPages(result.meta.totalPages);
        setTotalVehicles(result.meta.total);

        // Fire-and-forget after that: it may land late, or never, and neither is
        // allowed to disturb the list.
        try {
          const accounts = await listAccounts({ signal: controller.signal });
          if (!controller.signal.aborted) setFleetEdgeAccounts(accounts || []);
        } catch {
          /* non-fatal */
        }
      } catch (apiError) {
        if (controller.signal.aborted) return;
        logger.warn('VehiclesPage', 'Failed to fetch vehicles', apiError);
        setVehicleError(apiError?.message || 'Failed to load vehicles.');
      } finally {
        if (!controller.signal.aborted) setIsLoadingVehicles(false);
      }
    };
    fetchVehicles();
    return () => controller.abort();
  }, [businessRefId, currentPage, itemsPerPage, refreshKey, manufacturerFilter, searchVehicleNo]);

  // --- Remove Vehicle ---
  const handleRemoveVehicle = async (vehicleIdToRemove) => {
    setFormError(null);
    setIsSubmitting(true);
    const token = getToken();
    if (!token) {
      toast.warn('No auth token found. Request may fail.');
    }
    const originalVehicles = [...vehicles];
    const removedVehicle = vehicles.find((v) => v.id === vehicleIdToRemove);
    setVehicles((prevVehicles) => prevVehicles.filter((v) => v.id !== vehicleIdToRemove));
    try {
      await VehicleService.removeVehicle(vehicleIdToRemove);
      toast.success(
        `Vehicle "${removedVehicle?.registration_no || vehicleIdToRemove}" removed successfully!`,
      );
      setIsDeleteModalOpen(false);
      setDeletingVehicle(null);
      // Re-sync paginated counts/pages with the server after removal. If that was the
      // only row on a page past the first, step back a page; otherwise refetch in place.
      if (originalVehicles.length === 1 && currentPage > 1) {
        setCurrentPage((p) => p - 1);
      } else {
        setRefreshKey((k) => k + 1);
      }
    } catch (apiError) {
      logger.warn('VehiclesPage', 'Failed to remove vehicle', apiError);
      const errorMessage = apiError?.message || 'Could not remove vehicle.';
      setFormError(errorMessage);
      toast.error(errorMessage);
      setVehicles(originalVehicles);
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Edit Vehicle ---
  // Activate a deactivated (moved-away) vehicle back into the current location.
  // Re-import moves it here (active here, deactivated where it was).
  const handleActivateHere = async (vehicle) => {
    try {
      await VehicleService.importVehicle(vehicle.id);
      toast.success('Vehicle activated in this location');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err?.message || 'Could not activate vehicle here');
    }
  };

  // --- Open Delete Modal ---
  const handleOpenDeleteModal = (vehicleToDelete) => {
    setDeletingVehicle(vehicleToDelete);
    setIsDeleteModalOpen(true);
  };

  // Build a map from accountId → account for fast lookup
  const accountMap = useMemo(() => buildAccountMap(fleetEdgeAccounts), [fleetEdgeAccounts]);
  const {
    index: linkIndex,
    data: linkData,
    error: linkError,
    openPanel: openRelinkPanel,
  } = useFleetLink();
  // Fleet-wide, not just this page of the table.
  const relinkCount = vehiclesNeedingAction(linkData);

  const [statusFilter, setStatusFilter] = useState('ALL');

  // --- Filter vehicles by registration number and status ---
  const filteredVehicles = useMemo(() => {
    let list = vehicles;
    if (statusFilter === 'ACTIVE') {
      list = list.filter((v) => v.status === 'ACTIVE' || v.isActive);
    } else if (statusFilter === 'UNASSIGNED') {
      list = list.filter((v) => !v.assignedDriver && !v.driver_id && !v.assigned_driver_id);
    } else if (statusFilter === 'FLEETEDGE') {
      list = list.filter((v) => Boolean(v.fleetEdgeAccountId || v.fleet_edge_vehicle_id));
    } else if (statusFilter === 'RELINK') {
      list = list.filter((v) => vehicleNeedsRelink(v, linkIndex));
    }
    return list;
  }, [vehicles, statusFilter, linkIndex]);

  const exportRows = useMemo(
    () => filteredVehicles.map((v) => mapVehicleForExport(v, accountMap, linkIndex)),
    [filteredVehicles, accountMap, linkIndex],
  );

  // Export must cover every matching vehicle, not just the currently-loaded
  // page — pull all pages from the API (capped at the backend's max `limit`
  // of 1000 per request) before applying the same search filter as the table.
  const fetchAllVehiclesForExport = async () => {
    const EXPORT_PAGE_LIMIT = 1000;
    const first = await VehicleService.getAllVehicles(businessRefId, 1, EXPORT_PAGE_LIMIT, {
      manufacturer: manufacturerFilter,
      search: searchVehicleNo,
    });
    const all = (first.data || []).map(normalizeVehicle);
    const totalPages = first.meta?.totalPages || 1;
    for (let page = 2; page <= totalPages; page += 1) {
      const next = await VehicleService.getAllVehicles(businessRefId, page, EXPORT_PAGE_LIMIT, {
        manufacturer: manufacturerFilter,
        search: searchVehicleNo,
      });
      all.push(...(next.data || []).map(normalizeVehicle));
    }
    return all.map((v) => mapVehicleForExport(v, accountMap, linkIndex));
  };

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const activeFilterCount =
    Number(Boolean(searchVehicleNo.trim())) + Number(Boolean(manufacturerFilter));

  const columns = useVehicleColumns({
    accountMap,
    manufacturers,
    linkIndex,
    linkLoading: !linkData && !linkError,
    onReconnect: openRelinkPanel,
    isSubmitting,
    onEdit: (vehicle) => navigate('/vehicles/add', { state: { editingVehicle: vehicle } }),
    onDelete: handleOpenDeleteModal,
    onActivateHere: handleActivateHere,
  });

  // The page renders without profile context or businessRefId.

  return (
    <div className="vehicles-page-container" style={themeColors}>
      <PageShell
        title="Vehicles"
        count={totalVehicles}
        filters={
          <FilterBar
            searchValue={searchVehicleNo}
            onSearchChange={(value) => {
              setSearchVehicleNo(value);
              setCurrentPage(1);
            }}
            activeCount={activeFilterCount}
            onClear={() => {
              setSearchVehicleNo('');
              setManufacturerFilter('');
              setCurrentPage(1);
              setStatusFilter('ALL');
            }}
            right={
              <div className="vehicle-table-manufacturer-filter">
                <label htmlFor="vehicle-table-manufacturer">Manufacturer</label>
                <select
                  id="vehicle-table-manufacturer"
                  value={manufacturerFilter}
                  onChange={(event) => {
                    setManufacturerFilter(event.target.value);
                    setCurrentPage(1);
                  }}
                >
                  <option value="">All manufacturers</option>
                  {manufacturers.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                  <option value="UNKNOWN">Unclassified</option>
                </select>
                {metadataError && (
                  <button type="button" onClick={retryMetadata}>
                    Retry manufacturers
                  </button>
                )}
              </div>
            }
            searchPlaceholder="Search registration or chassis number"
            chips={[
              { key: 'ALL', label: 'All', count: totalVehicles },
              { key: 'ACTIVE', label: 'Active Fleet' },
              { key: 'UNASSIGNED', label: 'Unassigned' },
              { key: 'FLEETEDGE', label: 'Account linked' },
              { key: 'RELINK', label: 'Needs reconnect', count: relinkCount },
            ]}
            selectedKeys={[statusFilter]}
            onToggleChip={(key) => setStatusFilter((cur) => (cur === key ? 'ALL' : key))}
          />
        }
        actions={
          <div className="vehicles-actions-btn-group">
            <ExportButton
              fetchAll={fetchAllVehiclesForExport}
              columns={VEHICLE_EXPORT_COLUMNS}
              filename="vehicles"
              meta={vehicleExportMeta({
                search: searchVehicleNo,
                manufacturer: manufacturerFilter,
                accountMap,
              })}
              disabled={!exportRows.length}
              newButtonStyle
              align="left"
            />
            <NewButton
              variant="secondary"
              type="button"
              text="Bulk Upload"
              prependIcon={<Upload size={15} />}
              onClick={() => setShowBulkPanel(true)}
              disabled={isSubmitting}
            />
            <NewButton
              variant="primary"
              type="button"
              text="Add Vehicle"
              prependIcon={<Plus size={15} strokeWidth={2.4} />}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                navigate('/vehicles/add');
              }}
              disabled={isSubmitting}
            />
          </div>
        }
      >
        {formError && (
          <p className="error-message" style={{ marginBottom: '10px', padding: '0 20px' }}>
            {formError}
          </p>
        )}

        <DataTable
          columns={columns}
          rows={filteredVehicles}
          rowKey={(vehicle) => vehicle.id}
          loading={isLoadingVehicles}
          error={vehicleError}
          onRetry={() => setRefreshKey((k) => k + 1)}
          showing={filteredVehicles.length}
          total={totalVehicles}
          activeFilters={activeFilterCount}
          paginated={true}
          pagination={
            totalPages > 1 || totalVehicles > 10 ? (
              <VehiclesPagination
                currentPage={currentPage}
                totalPages={totalPages}
                handlePageChange={handlePageChange}
              />
            ) : null
          }
          emptyTitle={
            !activeFilterCount && vehicles.length === 0
              ? 'No vehicles added yet'
              : 'No vehicles match your filters'
          }
          emptyHint={
            !activeFilterCount && vehicles.length === 0
              ? 'Click "Add Vehicle" to start.'
              : 'Try a different registration number.'
          }
          emptyAction={
            <NewButton
              variant="primary"
              type="button"
              text="Add Vehicle"
              prependIcon={<Plus size={16} />}
              onClick={() => navigate('/vehicles/add')}
            />
          }
          onRowClick={(vehicle) => {
            // Clicking a row opens the vehicle profile (360) page.
            navigate(`/vehicles/${encodeURIComponent(vehicle.registration_no)}`);
          }}
        />
      </PageShell>

      {/* Delete Vehicle Modal */}
      <DeleteVehicleModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeletingVehicle(null);
        }}
        onConfirm={handleRemoveVehicle}
        vehicle={deletingVehicle}
        isLoading={isSubmitting}
      />

      {/* Bulk Upload Side Panel */}
      <BulkUploadVehiclesPanel
        isOpen={showBulkPanel}
        onClose={() => setShowBulkPanel(false)}
        onUploaded={() => setRefreshKey((k) => k + 1)}
      />
    </div>
  );
};

export default VehiclesPage;

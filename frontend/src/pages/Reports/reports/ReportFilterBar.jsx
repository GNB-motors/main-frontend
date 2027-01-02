import ManufacturerFilter from '../../../components/filters/ManufacturerFilter';
import { RotateCcw } from 'lucide-react';
import { useActiveBranch } from '../../../contexts/BranchContext';
import { ReportDateRange, ReportSearch, ReportSelect } from './ReportFrame';
import { DriverPicker, VehiclePicker } from './ReportEntityPicker';
import useReportFilterParams from './useReportFilterParams';
import useCopy from '@/i18n/useCopy';
import REPORTS_COPY from '../copy';
import './ReportFilterBar.css';

/**
 * ReportFilterBar — the one filter row every consolidated report uses.
 *
 * The controls are fixed and ordered (location, range presets, dates, search,
 * vehicle, driver) so two reports filter the same way; a report with something
 * extra to narrow by passes it through `extra`. Every control writes straight
 * to the URL, so a filtered report is shareable and survives a refresh without
 * the report holding any filter state of its own.
 *
 *   <ReportFrame filters={<ReportFilterBar searchPlaceholder="Search driver or phone" />} … />
 *
 * Hide a control the report cannot use: showVehicle={false} showDriver={false}
 * showSearch={false} showLocation={false}. `extra` is a node, or a function
 * receiving { filters, setFilter } when the control has to read the URL state.
 */
export default function ReportFilterBar({
  searchPlaceholder = null,
  showSearch = true,
  showLocation = true,
  showVehicle = true,
  showDriver = true,
  extra = null,
  // The quick range the report opens on; the same value the report passes to
  // useReportFilterParams.
  defaultDates = '',
  // One row: no "N filters applied" line, a Reset at the end of the row, and
  // no Location control for an organization that has a single location.
  compact = false,
}) {
  const { filters, range, activeCount, setFilter, setFilters, clearFilters } =
    useReportFilterParams({ defaultDates });
  const { branches } = useActiveBranch();
  const { t } = useCopy(REPORTS_COPY);
  const offerLocation = showLocation && (!compact || branches.length > 0);

  const locationOptions = [
    { value: '', label: t('barAllLocations') },
    ...branches.map((b) => ({ value: String(b._id), label: b.name })),
  ];

  return (
    <div className="rpt-bar">
      <div className="rpt-bar-row">
        {offerLocation ? (
          <ReportSelect
            label={t('barLocation')}
            value={filters.loc}
            onChange={(value) => setFilter('loc', value)}
            options={locationOptions}
            width={compact ? 150 : 180}
          />
        ) : null}

        <ReportDateRange
          from={range.from}
          to={range.to}
          dates={filters.dates}
          onChange={setFilters}
        />

        <ManufacturerFilter
          value={filters.manufacturer}
          onChange={(manufacturer) => setFilter('manufacturer', manufacturer)}
        />

        {showVehicle ? (
          <VehiclePicker
            manufacturer={filters.manufacturer}
            value={filters.vehicle}
            valueLabel={filters.vehicleLabel}
            onChange={(id, row) => setFilters({ vehicle: id, vehicleLabel: row?.label || '' })}
          />
        ) : null}

        {showDriver ? (
          <DriverPicker
            value={filters.driver}
            valueLabel={filters.driverLabel}
            onChange={(id, row) => setFilters({ driver: id, driverLabel: row?.label || '' })}
          />
        ) : null}

        {showSearch ? (
          <ReportSearch
            value={filters.search}
            onChange={(value) => setFilter('search', value)}
            placeholder={searchPlaceholder}
          />
        ) : null}

        {typeof extra === 'function' ? extra({ filters, setFilter }) : extra}

        {compact && activeCount ? (
          <button type="button" className="rpt-btn rpt-btn--ghost" onClick={clearFilters}>
            <RotateCcw size={14} aria-hidden="true" /> {t('barReset')}
          </button>
        ) : null}
      </div>

      {compact ? null : (
        <div className="rpt-bar-foot">
          <span className="rpt-bar-count">
            {activeCount
              ? t(activeCount === 1 ? 'barFilterOne' : 'barFilterMany', { n: activeCount })
              : t('barShowingAll')}
          </span>
          {activeCount ? (
            <button type="button" className="rpt-btn rpt-btn--ghost" onClick={clearFilters}>
              <RotateCcw size={14} aria-hidden="true" /> {t('barResetFilters')}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

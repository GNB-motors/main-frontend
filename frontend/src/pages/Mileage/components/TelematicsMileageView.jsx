import { useState } from 'react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import EnterprisePagination from '@/components/ui/EnterprisePagination';
import telematicsRows from '../telematicsRows';
import TelematicsCharts from './TelematicsCharts';
import telematicsColumns from './telematicsColumns';
import WhyNumbersDiffer from './WhyNumbersDiffer';
import '@/components/ui/designScope.css';
import './telematicsMileage.css';

const pageSize = 15;

/** The telematics table; its read is shared with the hub's top figures (useTelematicsMileage). */
export default function TelematicsMileageView({
  range,
  fleet,
  searchQuery = '',
  sort: controlledSort,
  onSort: onControlledSort,
  page: controlledPage,
  onPageChange: onControlledPageChange,
  toolbarTarget = null,
  onOpenTruck = null,
}) {
  const [localSort, setLocalSort] = useState({ sortBy: 'odometerKm', order: 'desc' });
  const [localPage, setLocalPage] = useState(1);
  const sort = controlledSort || localSort;
  const setSort = onControlledSort || setLocalSort;
  const page = controlledPage ?? localPage;
  const setPage = onControlledPageChange || setLocalPage;
  const serverPaged = Boolean(fleet.data?.meta);
  const rawRows = fleet.data?.vehicles;
  const scoped = serverPaged
    ? rawRows || []
    : telematicsRows(rawRows, { manufacturer: range.manufacturer });
  const rows = serverPaged ? scoped : telematicsRows(scoped, { search: searchQuery, ...sort });
  const scope = JSON.stringify([range.from, range.to, range.manufacturer, searchQuery, sort]);
  const [currentScope, setCurrentScope] = useState(scope);
  if (currentScope !== scope) {
    setCurrentScope(scope);
    if (!serverPaged) setPage(1);
  }
  const totalItems = serverPaged ? fleet.data.meta.total ?? rows.length : rows.length;
  const totalPages = serverPaged
    ? fleet.data.meta.totalPages || 1
    : Math.max(1, Math.ceil(rows.length / pageSize));
  const activePage = serverPaged ? fleet.data.meta.page || page : Math.min(page, totalPages);
  const pageRows = serverPaged
    ? rows
    : rows.slice((activePage - 1) * pageSize, activePage * pageSize);
  const chartRows = fleet.data?.chart || rows;
  return (
    <div className="ui-design tmil">
      <div className="tmil-table">
        <OperationalTable
          toolbarTarget={toolbarTarget}
          chartView={<TelematicsCharts rows={chartRows} />}
          columns={telematicsColumns({ onOpenTruck })}
          rows={pageRows}
          rowKey={(row) => row.registrationNumber}
          toolbarLead={
            <p className="tmil-table-title">
              Trucks <span>{totalItems}</span>
            </p>
          }
          sortBy={sort.sortBy}
          sortOrder={sort.order}
          onSort={(sortBy) => {
            const next =
              sort.sortBy === sortBy
                ? { sortBy, order: sort.order === 'asc' ? 'desc' : 'asc' }
                : { sortBy, order: 'desc' };
            setSort(next);
            if (serverPaged) setPage(1);
          }}
          loading={fleet.loading && !fleet.data}
          error={fleet.error}
          onRetry={fleet.refetch}
          emptyTitle="No trucks match these filters"
          pagination={
            <EnterprisePagination
              page={activePage}
              pageSize={pageSize}
              totalPages={totalPages}
              totalItems={totalItems}
              onPageChange={setPage}
            />
          }
        />
      </div>
      <WhyNumbersDiffer hasEngineReports={chartRows.some((row) => row.fuelL != null)} />
    </div>
  );
}

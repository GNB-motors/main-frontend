import { useEffect, useState } from 'react';
import { Droplets, Gauge, IndianRupee, MessageCircleQuestion } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import DataTable from '@/components/ui/DataTable';
import { useApi } from '@/hooks/useApi';
import useUrlFilter from '@/hooks/useUrlFilter';
import { getFuelChecks } from '@/services/FuelChecksService';
import { ReportFooter, ReportKpis } from '../../Reports/reports/ReportFrame';
import IntelligenceDataState from '../../Intelligence/IntelligenceDataState';
import { RESULTS, kpiValues, resultChips } from './fuelChecksModel';
import { fuelCheckColumns } from './fuelCheckColumns';
import FuelCheckDrawer from './FuelCheckDrawer';
import FuelCoverage from './FuelCoverage';

/** The list of drops: what left the tanks, how sure it is, and what to answer. */
export default function FuelCases({ from, to, vehicle, driver }) {
  const [result, setResult] = useUrlFilter('result', '', ['', ...Object.keys(RESULTS)]);
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [openRow, setOpenRow] = useState(null);
  // Trucks picked in the Digest travel with its link, so both count the same trucks.
  const trucks = params.get('trucks') || '';
  const scope = JSON.stringify([from, to, vehicle, trucks, driver, result, page]);
  const read = useApi(
    (signal) => getFuelChecks({ from, to, vehicle, trucks, driver, result, page, signal }),
    [scope],
    { scopeKey: scope },
  );

  const data = read.data;
  const items = data?.items || [];
  // A link or a refresh opens a case by its id, also when it is on another page or day.
  const linkedCase = params.get('case');
  // The row as it is in the list now: an answer changes its result.
  const shownRow =
    items.find((row) =>
      openRow ? row.id === openRow.id : linkedCase && row.caseId === linkedCase,
    ) || openRow;
  const caseId = openRow ? openRow.caseId : linkedCase;

  const setCaseParam = (id) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (id) next.set('case', id);
      else next.delete('case');
      return next;
    });
  const showAllTrucks = () => {
    setPage(1);
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('trucks');
      return next;
    });
  };
  const open = (row) => {
    setOpenRow(row);
    if (row.caseId) setCaseParam(row.caseId);
  };
  const close = () => {
    setOpenRow(null);
    if (linkedCase) setCaseParam(null);
  };

  const kpis = kpiValues(data?.totals);
  const totalPages = Math.max(1, Math.ceil((data?.total || 0) / (data?.limit || 1)));
  const nothingChecked = data?.coverage?.trucks > 0 && data.coverage.checked === 0;
  useEffect(() => {
    // An answer can remove the last row of the last page from the active filter.
    if (data && !read.loading && !read.error && page > totalPages) setPage(totalPages);
  }, [data, read.loading, read.error, page, totalPages]);

  return (
    <section aria-label="Fuel checks" aria-busy={read.loading}>
      <IntelligenceDataState
        loading={read.loading && !data}
        loadingVariant="table"
        error={read.error}
        what="The list of fuel checks"
        onRetry={read.refetch}
      >
        <FuelCoverage coverage={data?.coverage} />
        {trucks ? (
          <p className="fck-note">
            Only the trucks you picked in the Daily Digest are shown.{' '}
            <button type="button" className="fck-truck" onClick={showAllTrucks}>
              Show all trucks
            </button>
          </p>
        ) : null}
        <div className="rpt fck-plain">
          <ReportKpis
            items={[
              {
                key: 'loss',
                label: 'Likely loss',
                value: kpis.loss,
                icon: Droplets,
                tone: 'red',
                hint: 'Drops where diesel left a parked truck and the level stayed down',
              },
              {
                key: 'diesel',
                label: 'Diesel and value',
                value: kpis.diesel,
                icon: IndianRupee,
                tone: 'blue',
                hint: 'Of the likely losses, at the diesel price of each truck',
              },
              {
                key: 'gauge',
                label: 'Gauges to repair',
                value: kpis.gauge,
                icon: Gauge,
                tone: 'orange',
                hint: 'Trucks whose fuel gauge jumped in this period',
              },
              {
                key: 'answer',
                label: 'To answer',
                value: kpis.answer,
                icon: MessageCircleQuestion,
                tone: 'violet',
                hint: 'Likely losses the owner has not answered yet',
              },
            ]}
          />
        </div>
        <div className="fck-chips" role="group" aria-label="Result">
          {resultChips(data?.counts, result).map((chip) => (
            <button
              key={chip.key || 'all'}
              type="button"
              aria-pressed={chip.key === result}
              onClick={() => {
                setPage(1);
                setResult(chip.key);
              }}
            >
              {chip.label} <span>{chip.count}</span>
            </button>
          ))}
        </div>
        <div className="rpt fck-plain">
          <DataTable
            columns={fuelCheckColumns({ onOpen: open })}
            rows={items}
            rowKey={(row) => row.id}
            showing={items.length}
            total={data?.total ?? items.length}
            onRowClick={open}
            emptyTitle={nothingChecked ? 'No truck could be checked' : 'No drop in this period'}
            emptyHint={
              nothingChecked
                ? 'Diesel can only be watched on a truck that sends its fuel level.'
                : 'Every truck that could be checked is fine here.'
            }
          />
          {data && (items.length || page > 1) ? (
            <ReportFooter
              summary={`${data.total} in this period${data.truncated ? ', the newest ones only' : ''}`}
              page={page}
              totalPages={totalPages}
              onPage={setPage}
            />
          ) : null}
        </div>
      </IntelligenceDataState>
      {openRow || linkedCase ? (
        <FuelCheckDrawer row={shownRow} caseId={caseId} onClose={close} onAnswered={read.refetch} />
      ) : null}
    </section>
  );
}

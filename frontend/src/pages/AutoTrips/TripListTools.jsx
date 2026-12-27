import { Link } from 'react-router-dom';
import { FileText, Search, ShieldCheck } from 'lucide-react';
import { formatNum } from '../../utils/formatters';
import FilterSelect from './FilterSelect';
import { PLANT_TO_PLANT, STATUSES } from './tripViews';

const SAP_OPTIONS = [
  { key: '', label: 'All' },
  { key: 'OVER', label: 'Over SAP' },
  { key: 'UNDER', label: 'Under SAP' },
  { key: 'WITHIN', label: 'Within' },
  { key: 'NO_SAP', label: 'No SAP' },
];

const withCount = (label, count) => (count ? `${label} (${formatNum(count)})` : label);

/** The filters of the trip list, each with its name, and the two pages beside it. */
export default function TripListTools({
  note,
  filters,
  counts,
  showSap,
  search,
  onSearch,
  onStatus,
  onLeg,
  onSap,
  reportHref,
  approvalsHref,
}) {
  const { status, leg, sapVerdict } = filters;
  const statuses = STATUSES.map((entry) => ({
    ...entry,
    label: ['CONFIRMED', 'DISMISSED'].includes(entry.key)
      ? withCount(entry.label, counts.tab(entry.key))
      : entry.label,
  }));
  const legs = [
    { key: '', label: 'All' },
    { key: PLANT_TO_PLANT, label: withCount('Plant to plant', counts.reposition) },
  ];
  const affected = status === 'NEEDS_REVIEW';
  const showAffected = affected || (status === '' && counts.review > 0);

  return (
    <div className="atx-tools">
      <div className="atx-search">
        <Search size={14} aria-hidden="true" />
        <input
          type="search"
          className="atx-search-input"
          placeholder="Search truck, driver or place"
          aria-label="Search trips by truck, driver or place"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
      </div>
      <FilterSelect label="Status" value={status} options={statuses} onChange={onStatus} />
      {showSap ? (
        <FilterSelect label="SAP" value={sapVerdict} options={SAP_OPTIONS} onChange={onSap} />
      ) : null}
      {/* Hidden only when we know that no truck ran from plant to plant. */}
      {leg || counts.reposition !== 0 ? (
        <FilterSelect label="Leg" value={leg} options={legs} onChange={onLeg} />
      ) : null}
      {showAffected ? (
        <div className="atx-segment" role="group" aria-label="Which trips">
          <button type="button" aria-pressed={!affected} onClick={() => onStatus('')}>
            All trips
          </button>
          <button
            type="button"
            aria-pressed={affected}
            title="Trips that need your answer"
            onClick={() => onStatus('NEEDS_REVIEW')}
          >
            Affected trips <span>{formatNum(counts.review)}</span>
          </button>
        </div>
      ) : null}
      <span className="atx-tools-note">{note}</span>
      {reportHref ? (
        <Link className="atx-quiet-link" to={reportHref}>
          <FileText size={14} aria-hidden="true" />
          Trip report
        </Link>
      ) : null}
      <Link className="atx-quiet-link" to={approvalsHref}>
        <ShieldCheck size={14} aria-hidden="true" />
        Trip approvals
      </Link>
    </div>
  );
}

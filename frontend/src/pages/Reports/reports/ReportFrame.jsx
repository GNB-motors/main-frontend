import { useMemo, useState } from 'react';
import { Calendar, Search, X } from 'lucide-react';
import { presetRange, rangeLabel } from '../../Mileage/mileageDates';
import './ReportFrame.css';
import SearchableSelect from '@/components/SearchableDropdown/SearchableSelect';
import useCopy from '@/i18n/useCopy';
import REPORTS_COPY from '../copy';

/**
 * ReportFrame — the one layout every Reports-page report uses, taken from the
 * AdBlue Telemetry Comparison report: the title and filters (dates, search,
 * vehicle, …) with export, then a data notice, KPI cards, the table (scrolling
 * inside itself under a fixed header row), and a count + pager footer.
 *
 * `layout`:
 * - 'stacked' (default): title + subtitle with export beside it, and the
 *   filters on their own full-width row below — for reports with many filters,
 *   which would otherwise wrap beside the title and leave a gap.
 * - 'inline': filters to the right of the title, on one row.
 *
 * `compact` keeps the same parts in less height (see ReportFrame.css), for a
 * report whose table should be the first thing on the screen.
 *
 *   <ReportFrame
 *     title="Vehicle Report" subtitle="…"
 *     filters={<><ReportDateRange …/><ReportSearch …/><VehiclePicker …/></>}
 *     actions={<ExportButton buttonClass="rpt-btn" …/>}
 *     notice={<ReportDataNotice …/>}
 *     kpis={[{ label: 'Fuel spend', value: '₹1.2L', icon: IndianRupee }]}
 *     footer={<ReportFooter summary="54 vehicles" page={2} totalPages={6} onPage={setPage} />}
 *   >
 *     <DataTable … />
 *   </ReportFrame>
 */
export default function ReportFrame({
  title,
  subtitle = null,
  // A way back to the page that opened the report, left of the title.
  back = null,
  filters = null,
  actions = null,
  notice = null,
  kpis = null,
  footer = null,
  layout = 'stacked',
  // Data first: the title and its subtitle share one line, the KPI cards are a
  // thin strip and the spacing is tight, so the table starts high on the page.
  compact = false,
  className = '',
  children,
}) {
  const text = (
    <div className="rpt-head-text">
      {title ? <h2>{title}</h2> : null}
      {subtitle ? <p>{subtitle}</p> : null}
    </div>
  );
  const heading = back ? (
    <div className="rpt-head-back">
      {back}
      {text}
    </div>
  ) : (
    text
  );

  return (
    <div
      className={`rpt ${compact ? 'rpt--compact' : ''} ${className}`.replace(/\s+/g, ' ').trim()}
    >
      {layout === 'inline' ? (
        <header className="rpt-head rpt-head--inline">
          {heading}
          {filters || actions ? (
            <div className="rpt-filters">
              {filters}
              {actions}
            </div>
          ) : null}
        </header>
      ) : (
        <header className="rpt-head rpt-head--stacked">
          <div className="rpt-head-row">
            {heading}
            {actions ? <div className="rpt-actions">{actions}</div> : null}
          </div>
          {filters ? <div className="rpt-filters">{filters}</div> : null}
        </header>
      )}
      {notice ? <div className="rpt-notice">{notice}</div> : null}
      {kpis && kpis.length ? <ReportKpis items={kpis} /> : null}
      <div className="rpt-body">{children}</div>
      {footer}
    </div>
  );
}

// `key` is the label's entry in the Reports words, read when the list is drawn
// so a language change reaches a report that is already open.
const PRESET_OPTIONS = [
  { value: 'TODAY', key: 'presetToday' },
  { value: 'YESTERDAY', key: 'presetYesterday' },
  { value: '7DAYS', key: 'preset7' },
  { value: '15DAYS', key: 'preset15' },
  { value: '30DAYS', key: 'preset30' },
  { value: 'MONTH', key: 'presetMonth' },
  { value: 'LAST_MONTH', key: 'presetLastMonth' },
  { value: 'CUSTOM', key: 'presetCustom' },
];

/**
 * Reusable Report Date Filter with Quick Date Range selector, clear range display,
 * and custom From/To inputs when Custom Range is active.
 */
export function ReportDateRange({
  from = '',
  to = '',
  dates = '',
  onChange,
  className = '',
  showPresetSelector = true,
}) {
  const { t } = useCopy(REPORTS_COPY);
  const [isCustomMode, setIsCustomMode] = useState(false);

  // Detect which preset matches the given from & to (or dates param)
  const detectedPreset = useMemo(() => {
    if (dates && dates !== 'CUSTOM') return dates;
    if (from && to) {
      for (const p of PRESET_OPTIONS) {
        if (p.value === 'CUSTOM') continue;
        const r = presetRange(p.value);
        if (r.from === from && r.to === to) return p.value;
      }
      return 'CUSTOM';
    }
    return '';
  }, [dates, from, to]);

  const activePreset = isCustomMode ? 'CUSTOM' : detectedPreset || 'CUSTOM';
  const showCustomInputs = activePreset === 'CUSTOM' || !showPresetSelector;

  const handlePresetChange = (presetKey) => {
    if (presetKey === 'CUSTOM') {
      setIsCustomMode(true);
      onChange({ from: from || '', to: to || '', dates: 'CUSTOM' });
      return;
    }
    setIsCustomMode(false);
    const range = presetRange(presetKey);
    onChange({ from: range.from, to: range.to, dates: presetKey });
  };

  const handleFromChange = (newFrom) => {
    setIsCustomMode(true);
    onChange({ from: newFrom, to, dates: '' });
  };

  const handleToChange = (newTo) => {
    setIsCustomMode(true);
    onChange({ from, to: newTo, dates: '' });
  };

  const activeRangeText = from && to ? rangeLabel({ from, to }) : '';

  return (
    <div className={`rpt-date-range-group ${className}`.trim()}>
      {showPresetSelector ? (
        <ReportSelect
          label={t('frameQuickRange')}
          value={activePreset}
          onChange={handlePresetChange}
          options={PRESET_OPTIONS.map((p) => ({ value: p.value, label: t(p.key) }))}
          width={155}
        />
      ) : null}

      {activeRangeText ? (
        <div className="rpt-field rpt-date-display">
          <span>{t('frameSelectedRange')}</span>
          <div
            className="rpt-date-range-badge"
            title={t('frameCurrentRange', { range: activeRangeText })}
          >
            <Calendar size={13} aria-hidden="true" />
            <span>{activeRangeText}</span>
          </div>
        </div>
      ) : null}

      {showCustomInputs ? (
        <>
          <label className="rpt-field">
            {t('frameFrom')}
            <input
              type="date"
              aria-label={t('frameFromDate')}
              value={from}
              max={to || undefined}
              onChange={(e) => handleFromChange(e.target.value)}
            />
          </label>
          <label className="rpt-field">
            {t('frameTo')}
            <input
              type="date"
              aria-label={t('frameToDate')}
              value={to}
              min={from || undefined}
              onChange={(e) => handleToChange(e.target.value)}
            />
          </label>
        </>
      ) : null}
    </div>
  );
}

export function ReportSearch({ value, onChange, placeholder = null }) {
  const { t } = useCopy(REPORTS_COPY);
  const hint = placeholder || t('frameSearch');
  return (
    <div className="rpt-search">
      <Search size={15} aria-hidden="true" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={hint}
        aria-label={hint}
      />
      {value ? (
        <button
          type="button"
          className="rpt-search-x"
          onClick={() => onChange('')}
          aria-label={t('frameClearSearch')}
        >
          <X size={13} />
        </button>
      ) : null}
    </div>
  );
}

/**
 * A labelled dropdown using the shared searchable control. options: [{ value, label }]; `onChange` receives the value as a
 * string, like a native <select>.
 */
export function ReportSelect({ label, value, onChange, options, width = 160 }) {
  return (
    <div className="rpt-field rpt-picker" style={{ width }}>
      {label}
      <SearchableSelect
        aria-label={`${label}: ${options.find((option) => String(option.value) === String(value))?.label || ''}`}
        value={value}
        onValueChange={(next) => onChange(String(next))}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SearchableSelect>
    </div>
  );
}

/** "Clear" — shown only while at least one filter is set. */
export function ReportClear({ active, onClear }) {
  const { t } = useCopy(REPORTS_COPY);
  if (!active) return null;
  return (
    <button type="button" className="rpt-btn rpt-btn--ghost" onClick={onClear}>
      {t('frameClear')}
    </button>
  );
}

const KPI_TONES = new Set(['blue', 'teal', 'violet', 'orange', 'red', 'green']);

/** KPI cards. items: [{ label, value, note?, icon?: LucideIcon, tone?: 'blue'|…, hint? }]. */
export function ReportKpis({ items }) {
  return (
    <div className="rpt-kpis">
      {items.map((item) => {
        const Icon = item.icon;
        const tone = KPI_TONES.has(item.tone) ? item.tone : 'blue';
        return (
          <div
            key={item.key || item.label}
            className={`rpt-kpi rpt-kpi--${tone}`}
            title={item.hint}
          >
            {Icon ? <Icon size={19} aria-hidden="true" /> : null}
            <div>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              {item.note ? <small>{item.note}</small> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The count line on the left, Previous · Page x of y · Next on the right. */
export function ReportFooter({ summary = null, page = 1, totalPages = 1, onPage = null }) {
  const { t } = useCopy(REPORTS_COPY);
  const pages = Math.max(1, totalPages || 1);
  return (
    <div className="rpt-foot">
      <span>{summary}</span>
      {onPage ? (
        <div className="rpt-pager">
          <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            {t('framePrevious')}
          </button>
          <span>{t('framePageOf', { page: Math.min(page, pages), pages })}</span>
          <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)}>
            {t('frameNext')}
          </button>
        </div>
      ) : null}
    </div>
  );
}

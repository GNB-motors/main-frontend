import { Fragment, useState } from 'react';
import { Route, ChevronDown, ChevronRight } from 'lucide-react';
import ExportButton from '../../components/ui/ExportButton';
import {
  BAR_COLORS,
  MODEL_SUMMARY_EXPORT_COLUMNS,
  countAtRisk,
  coverageLabel,
  dutyTitleOf,
  groupByDuty,
  modelSummaryExportRows,
  rankLabel,
} from './modelComparisonLogic';

/**
 * The comparison itself, grouped by duty.
 *
 * This table is deliberately NOT a leaderboard. There is no "Best" badge and no
 * single axis across the fleet, because a row from one duty has no business
 * sitting beside a row from another. Inside a duty group the rows are ordered by
 * km/L and the rank column says, in words, why a row was or was not ranked —
 * a model measured on a fortnight does not get a trophy for beating one measured
 * on a season.
 *
 * Every number in a row carries the coverage behind it, in the same row, and the
 * row can be expanded to the trucks it rests on.
 */
const ModelSummaryTable = ({ data, meta, selectedKey, onSelectModel, showExport = true }) => {
  const [openKey, setOpenKey] = useState(null);
  const groups = groupByDuty(data);

  const toggle = (key) => setOpenKey((cur) => (cur === key ? null : key));

  return (
    <div className="mc-card">
      <div className="mc-card-header">
        <div className="mc-card-icon" style={{ background: 'rgba(99,102,241,0.10)' }}>
          <Route size={16} color="#6366F1" />
        </div>
        <div className="mc-card-header-text">
          <h3 className="mc-card-title">Model comparison</h3>
          <span className="mc-card-sub">
            Models are compared only inside a duty group, and only when they have been measured.
          </span>
        </div>
        {showExport ? (
          <div style={{ marginLeft: 'auto' }}>
            <ExportButton
              rows={modelSummaryExportRows(data)}
              columns={MODEL_SUMMARY_EXPORT_COLUMNS}
              filename="model-comparison"
              meta={{
                filters: [{ label: 'Model rows', value: data.length }],
                generatedAt: new Date(),
              }}
            />
          </div>
        ) : null}
      </div>

      <div className="mc-table-wrapper">
        <table className="mc-table">
          <thead>
            <tr>
              <th />
              <th>Model</th>
              <th className="mc-th-right">Bill km/L</th>
              <th className="mc-th-right">ECU km/L</th>
              <th className="mc-th-right">Gap</th>
              <th className="mc-th-right">Duty pool</th>
              <th>Coverage</th>
              <th className="mc-th-right">Tolerance</th>
              <th>Rank in this duty</th>
            </tr>
          </thead>
          {groups.map((group, gi) => (
            <tbody key={group.id}>
              <tr className="mc-duty-header-row">
                <td colSpan={9}>
                  <span className="mc-duty-header" style={{ borderLeftColor: BAR_COLORS[gi % BAR_COLORS.length] }}>
                    {dutyTitleOf(group.id, meta)}
                  </span>
                </td>
              </tr>
              {group.rows.map((row, index) => {
                const rank = rankLabel(row);
                const isSelected = row.key === selectedKey;
                const isOpen = openKey === row.key;
                const atRisk = countAtRisk(row.vehicles, row.bill?.kmPerL, row.tolerancePct);
                return (
                  <Fragment key={row.key}>
                    <tr
                      className={`mc-table-row${isSelected ? ' mc-row-selected' : ''}`}
                      onClick={() => onSelectModel(row.key)}
                    >
                      <td className="mc-td-right">
                        <button
                          type="button"
                          className="mc-expand-btn"
                          aria-label={isOpen ? 'Hide trucks' : 'Show trucks'}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggle(row.key);
                          }}
                        >
                          {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </button>
                      </td>
                      <td className="mc-td-model">
                        <div className="mc-model-cell">
                          <span
                            className="mc-model-dot"
                            style={{ background: BAR_COLORS[index % BAR_COLORS.length] }}
                          />
                          <span>{row.model}</span>
                        </div>
                      </td>
                      <td className="mc-td-right mc-td-primary">
                        {row.bill?.kmPerL ?? '—'}
                        {atRisk > 0 ? <span className="mc-at-risk-badge">{atRisk}</span> : null}
                      </td>
                      <td className="mc-td-right">{row.ecu?.kmPerL ?? '—'}</td>
                      <td className="mc-td-right">
                        {row.billEcuGapPct == null ? '—' : `${row.billEcuGapPct}%`}
                      </td>
                      <td className="mc-td-right">{row.expected?.dutyPoolKmPerL ?? '—'}</td>
                      <td>
                        <span className="mc-coverage-cell">{coverageLabel(row)}</span>
                      </td>
                      <td className="mc-td-right">
                        {row.tolerancePct == null ? 'not learned' : `±${row.tolerancePct}%`}
                      </td>
                      <td>
                        <span
                          className={rank.ranked ? 'mc-rank-badge' : 'mc-rank-badge mc-rank-none'}
                          title={rank.text}
                        >
                          {rank.ranked ? rank.text : 'Not ranked'}
                        </span>
                        {!rank.ranked && row.compareNote ? (
                          <span className="mc-rank-note">{row.compareNote}</span>
                        ) : null}
                      </td>
                    </tr>
                    {isOpen ? (
                      <tr className="mc-table-row mc-truck-row">
                        <td colSpan={9}>
                          <table className="mc-table mc-truck-table">
                            <thead>
                              <tr>
                                <th>Truck</th>
                                <th className="mc-th-right">Bill km/L</th>
                                <th className="mc-th-right">ECU km/L</th>
                                <th className="mc-th-right">Own bill↔ECU bias</th>
                                <th className="mc-th-right">Cycles</th>
                                <th className="mc-th-right">Days measured</th>
                                <th className="mc-th-right">Median km/fill</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(row.vehicles ?? []).map((v) => (
                                <tr key={v.vehicleId}>
                                  <td>{v.vehicleNumber}</td>
                                  <td className="mc-td-right">{v.kmPerL ?? '—'}</td>
                                  <td className="mc-td-right">{v.ecuKmPerL ?? '—'}</td>
                                  <td className="mc-td-right">
                                    {typeof v.ecuBillBiasPct === 'number'
                                      ? `${(v.ecuBillBiasPct * 100).toFixed(1)}%`
                                      : '—'}
                                  </td>
                                  <td className="mc-td-right">{v.cycles}</td>
                                  <td className="mc-td-right">{v.observedDays}</td>
                                  <td className="mc-td-right">{v.medianCycleKm ?? '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
};

export default ModelSummaryTable;
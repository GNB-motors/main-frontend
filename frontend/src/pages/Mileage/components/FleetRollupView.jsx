import React from 'react';
import OperationalTable from '@/components/operationalCharts/OperationalView';
import { useApi } from '../../../hooks/useApi';
import { MileageApi } from '../mileageApi';
import ViewKpiBar from './ViewKpiBar';
import EmptyState from '../../../components/cluster/EmptyState';
import ErrorCard from '../../../components/redesign/ErrorCard';
import { Skeleton } from '../../../components/ui/skeleton';
import {
  DASH,
  UNIT_TEXT,
  dutyCut,
  ecuCrossCheck,
  fleetHeadline,
  groupCards,
  learnedGate,
  rankingRows,
  withheldRows,
  windowText,
} from '../rollupModel';

/**
 * The fleet km/L roll-up — GET /api/mileage-rollup.
 *
 * One number for the whole fleet: Σ km ÷ Σ litres over COMPLETED fill-to-full
 * cycles. It is never the mean of per-truck rates, and the ECU figure beside
 * it is a SECOND number over the same counted cycles — never averaged into the
 * first. Anything the roll-up does not have is a dash with the reason it is
 * not there.
 */

const RANKING_COLUMNS = [
  {
    key: 'rank',
    label: '#',
    width: 48,
    render: (r) => <span className="num">{r.rank ?? DASH}</span>,
  },
  {
    key: 'truck',
    label: 'Truck',
    render: (r) => (
      <span className="mhub-cell">
        <span className="mhub-plate">{r.registrationNumber}</span>
        {r.model ? <span className="mhub-sub">{r.model}</span> : null}
      </span>
    ),
  },
  {
    key: 'duty',
    label: 'Duty group',
    render: (r) => <span className="mhub-dim">{r.duty}</span>,
  },
  {
    key: 'kmPerL',
    label: 'km/L',
    align: 'right',
    render: (r) => <span className="num">{r.kmPerLText}</span>,
  },
  {
    key: 'expected',
    label: 'Should be',
    align: 'right',
    render: (r) => (
      <span className="mhub-cell">
        <span className="num">{r.expectedText}</span>
        <span className="mhub-sub">{r.expectedReason || r.expectedBasis || ''}</span>
      </span>
    ),
  },
  {
    key: 'variance',
    label: 'vs should be',
    align: 'right',
    render: (r) => (
      <span className="mhub-cell">
        <span className="num">{r.varianceText}</span>
        <span className="mhub-sub">{r.varianceReason || ''}</span>
      </span>
    ),
  },
  {
    key: 'cycles',
    label: 'Cycles',
    align: 'right',
    render: (r) => <span className="num">{r.cycles ?? DASH}</span>,
  },
];

export default function FleetRollupView({ range, kpiTarget = null, toolbarTarget = null }) {
  const scopeKey = JSON.stringify([range.manufacturer, range.from, range.to]);
  const rollup = useApi(
    (signal) => MileageApi.rollup(range, signal),
    [range.manufacturer, range.from, range.to],
    { scopeKey },
  );
  const result = rollup.data?.kmPerLitre;
  const headline = fleetHeadline(result);
  const ecu = ecuCrossCheck(result);
  const ready = Boolean(result) && !rollup.error;
  const pending = rollup.loading ? '…' : DASH;
  const unavailable = rollup.error
    ? 'Could not load fleet mileage'
    : 'No fleet mileage result for these dates';
  return (
    <>
      <ViewKpiBar
        target={kpiTarget}
        items={[
          {
            label: 'Fleet km/L',
            value: ready ? headline.text : pending,
            note: ready ? headline.reason || headline.foot : unavailable,
          },
          {
            label: 'Engine (ECU) km/L',
            value: ready ? ecu.text : pending,
            note: ready ? ecu.reason || ecu.over : unavailable,
          },
          {
            label: 'Bill vs engine',
            value: ready ? ecu.gapText : pending,
            note: ready ? ecu.gapReason || ecu.pctText : unavailable,
          },
          {
            label: 'Trucks ranked',
            value: ready ? (result.fleet?.vehiclesPublished ?? DASH) : pending,
            note: ready ? headline.trucks : unavailable,
          },
        ]}
      />
      <FleetRollupContent range={range} rollup={rollup} toolbarTarget={toolbarTarget} />
    </>
  );
}

function FleetRollupContent({ range, rollup, toolbarTarget }) {
  const data = rollup.data || null;
  const kmPerLitre = data?.kmPerLitre || null;

  if (rollup.error) {
    return (
      <ErrorCard
        title="Couldn’t load the fleet mileage"
        error={rollup.error}
        onRetry={rollup.refetch}
      />
    );
  }

  if (!data) {
    return (
      <div
        className="mhub-table-skeleton"
        role="status"
        aria-busy="true"
        aria-label="Loading the fleet mileage roll-up"
      >
        <span className="sr-only">Loading…</span>
        {[0, 1, 2, 3, 4].map((row) => (
          <Skeleton key={row} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (!kmPerLitre) {
    return (
      <EmptyState
        title="No fleet mileage result for these dates"
        hint="A mileage figure appears once eligible full-tank cycles are completed."
      />
    );
  }

  const ecu = ecuCrossCheck(kmPerLitre);
  const groups = groupCards(kmPerLitre);
  const rows = rankingRows(kmPerLitre);
  const withheld = withheldRows(kmPerLitre);
  const gate = learnedGate(kmPerLitre);
  const cut = dutyCut(kmPerLitre);
  const win = windowText(kmPerLitre);

  return (
    <div className="mhub">
      <OperationalTable
        toolbarTarget={toolbarTarget}
        charts={() => [
          {
            title: 'Truck mileage vs expected',
            unit: '%',
            signed: true,
            positiveTone: 'good',
            negativeTone: 'bad',
            positive: 'Higher mileage',
            negative: 'Lower mileage',
            points: rows.map((row) => ({
              label: row.registrationNumber,
              value: row.variancePct,
              details: [
                ['Duty', row.duty],
                ['Mileage', row.kmPerL, 'km/L'],
                ['Expected', row.expectedKmPerL, 'km/L'],
              ],
            })),
          },
        ]}
        columns={RANKING_COLUMNS}
        rows={rows}
        rowKey={(r) => r.registrationNumber}
        loading={Boolean(rollup.loading) && rows.length === 0}
        error={null}
        showing={rows.length}
        total={rows.length}
        emptyTitle="No truck has cleared the evidence gate yet"
        emptyHint="The gate is learned per duty group, from this org’s own trucks."
      />

      {range?.manufacturer && (
        <p className="mhub-note">Fleet breakdown covers all manufacturers.</p>
      )}
      <details className="mhub-box mhub-how">
        <summary>How this is measured {win && <span className="mhub-dim">{win}</span>}</summary>
        <div className="mhub-kv">
          <span>Unit</span>
          <span>{UNIT_TEXT}</span>
        </div>
        <div className="mhub-kv">
          <span>Headline</span>
          <span>Σ km ÷ Σ litres over completed fill-to-full cycles</span>
        </div>
        <p className="mhub-footnote">
          Cycles completed in these dates (IST), including their full distance and diesel even if
          they started earlier. Unusable cycles are excluded as in the fill-to-fill KPI.
        </p>
        <div className="mhub-kv">
          <span>Cross-check</span>
          <span>
            {ecu.over || 'The ECU figure is a second number over the same counted cycles.'}
          </span>
        </div>
        {ecu.uncoveredNote ? (
          <div className="mhub-kv">
            <span>Not covered by the engine</span>
            <span>{ecu.uncoveredNote}</span>
          </div>
        ) : null}
        <div className="mhub-kv">
          <span>Duty cut</span>
          <span>
            {cut.cutText}
            {cut.cutReason ? ` — ${cut.cutReason}` : ''}
          </span>
        </div>
        <div className="mhub-kv">
          <span>Evidence gate</span>
          <span>
            {gate.basis
              ? 'Learned per duty group from this org’s own distribution'
              : 'Not learned yet'}
            {gate.learnedAt ? ` · learned ${gate.learnedAt}` : ''}
          </span>
        </div>
      </details>

      <details className="mhub-box mhub-how">
        <summary>Duty groups and excluded trucks</summary>
        <div className="mhub-cols">
          {groups.map((group) => (
            <div className="mhub-box" key={group.key}>
              <h3>{group.label}</h3>
              <div className="mhub-kv">
                <span>km/L</span>
                <span>{group.text}</span>
              </div>
              {group.reason ? <p className="mhub-reason">{group.reason}</p> : null}
              <div className="mhub-kv">
                <span>Trucks counted</span>
                <span>
                  {group.vehiclesCounted ?? DASH} of {group.vehicles ?? DASH}
                </span>
              </div>
              <div className="mhub-kv">
                <span>Cycles</span>
                <span>{group.cycles ?? DASH}</span>
              </div>
              <div className="mhub-kv">
                <span>Distance / diesel</span>
                <span>
                  {group.km ?? DASH} km · {group.litres ?? DASH} L
                </span>
              </div>
              {!group.ranked && group.excludeNote ? (
                <p className="mhub-reason">{group.excludeNote}</p>
              ) : null}
              {group.excluded.length ? (
                <ul className="mhub-list">
                  {group.excluded.map((t) => (
                    <li key={t.registrationNumber}>
                      <span className="mhub-plate">{t.registrationNumber}</span> {t.reason}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      </details>

      <div className="mhub-cols">
        <details className="mhub-box mhub-how">
          <summary>Held back</summary>
          {withheld.length ? (
            <ul className="mhub-list">
              {withheld.map((t) => (
                <li key={t.registrationNumber}>
                  <span className="mhub-plate">{t.registrationNumber}</span> — {t.reason}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mhub-reason">
              Every truck in this window cleared its duty group&rsquo;s evidence gate.
            </p>
          )}
        </details>
        <details className="mhub-box mhub-how">
          <summary>What the gate asks for</summary>
          {gate.rows.length ? (
            gate.rows.map((row) => (
              <div className="mhub-kv" key={row.key}>
                <span>{row.label}</span>
                <span>
                  {row.text}
                  {row.trucks == null ? '' : ` · ${row.trucks} trucks`}
                </span>
              </div>
            ))
          ) : (
            <p className="mhub-reason">
              No evidence bar has been learned yet, so no truck is published and none is held back.
            </p>
          )}
        </details>
      </div>
    </div>
  );
}

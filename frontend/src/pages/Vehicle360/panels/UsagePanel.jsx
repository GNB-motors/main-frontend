import PanelErrorBoundary from '../../../components/cluster/PanelErrorBoundary';
import EmptyState from '../../../components/cluster/EmptyState';
import {
  buildUsageTiles,
  formatKm,
  formatL,
  formatKpl,
} from '../vehicleUsageLogic';

/**
 * One reading, one source, one window. The source line is not decoration: on
 * this page two systems hold a distance and a reader who cannot tell which is
 * which cannot act on either.
 */
function Tile({ reading: r, children, emptyTitle, emptyHint }) {
  if (!r.present) {
    return (
      <div className="v360-ledger v360-ledger--empty">
        <EmptyState title={emptyTitle} hint={emptyHint} />
      </div>
    );
  }
  return (
    <div className="v360-ledger">
      <p className="v360-ledger-title">{children.label}</p>
      <p className="v360-ledger-value">{children.value}</p>
      <p className="v360-ledger-source">
        Source: {r.sourceLabel}
        {r.granularity ? ` · ${r.granularity}` : ''}
        {r.windows ? ` · ${r.windows} row${r.windows === 1 ? '' : 's'}` : ''}
      </p>
      <p className="v360-ledger-window">Window: {r.windowLabel}</p>
      {children.foot ? <p className="v360-ledger-foot">{children.foot}</p> : null}
    </div>
  );
}

/**
 * The usage ledger. Ours and truth are printed side by side and the difference
 * between them is printed with them. They are never merged: the two come from
 * different systems measuring different things, and the disagreement is the
 * most useful thing on the card.
 */
export default function UsagePanel({ usage, loading, error }) {
  if (error) {
    return (
      <EmptyState
        title="Could not read this truck's usage"
        hint="The usage ledger reads the telemetry tiles, the odometer reconciliation and BD's contract sheet. The request did not complete — retry, and if it keeps failing this organization's feature access may not cover this surface."
      />
    );
  }

  if (loading && !usage) {
    return <EmptyState title="Reading the usage ledger…" />;
  }

  if (!usage) {
    return (
      <EmptyState
        title="No usage ledger for this truck yet"
        hint="This card will show distance and fuel efficiency for this truck from the telemetry tiles, the odometer's own distance, and BD's contract kilometres per lane — each labelled with the system it came from. Nothing has been requested yet."
      />
    );
  }

  const tiles = buildUsageTiles(usage);
  const { distance, kpl, sap } = tiles;

  return (
    <PanelErrorBoundary name="vehicle-usage">
      <div className="v360-panel">
        <section className="v360-card">
          <div className="v360-card-head">
            <p className="v360-card-title">Usage</p>
            <span className="v360-card-lede">
              Two systems hold a distance for this truck. Both are printed.
            </span>
          </div>

          <div className="v360-ledger-grid">
            <Tile
              reading={distance.ours}
              emptyTitle="No telemetry distance"
              emptyHint="This card will show the distance our telemetry tiles attribute to this truck. No additive tile is held for it yet — an iALERT truck gets one row a day, a FleetEdge truck one an hour, so an empty tile usually means the feed has not reported rather than that the truck stood still."
            >
              {{
                label: 'Distance — ours',
                value: formatKm(distance.ours.value),
                foot: kpl.ours.present
                  ? `${formatL(kpl.ours.litres)} burned · ${formatKpl(kpl.ours.value)}`
                  : null,
              }}
            </Tile>

            <Tile
              reading={distance.truth}
              emptyTitle="No odometer reconciliation"
              emptyHint="This card will show what the truck's own odometer moved over the window, next to the road-matched kilometres. The reconciliation job has not written a window for this truck yet, so there is no independent figure to check ours against."
            >
              {{
                label: 'Distance — odometer',
                value: formatKm(distance.truth.value),
                foot:
                  distance.truth.roadMatchedKm != null
                    ? `${formatKm(distance.truth.roadMatchedKm)} road-matched`
                    : null,
              }}
            </Tile>

            <Tile
              reading={kpl.ours}
              emptyTitle="No fuel efficiency"
              emptyHint="This card will show km/L as total kilometres divided by total litres over the window — not the average of the per-window figures. It needs a window that carries both distance and litres; this one carries distance only."
            >
              {{
                label: 'Fuel efficiency',
                value: formatKpl(kpl.ours.value),
                foot: kpl.ours.basis,
              }}
            </Tile>
          </div>

          {/* The cross-check, and nothing more. No verdict: deciding whether a
              gap matters needs a band learned per org, not one written here.
              The difference is over the odometer's own span — comparing our
              whole tile history against the reconciliation's coverage would
              print missing windows as disagreement. */}
          {distance.both ? (
            <div className={`v360-note ${distance.disagrees ? 'v360-note--warn' : ''}`}>
              <strong>
                {distance.disagrees ? 'These two do not agree.' : 'These two agree.'}
              </strong>{' '}
              Over {distance.comparedWindowLabel.toLowerCase()} — the span the odometer windows
              actually cover — ours reads {formatKm(distance.oursInTruthSpanKm)} and the odometer
              reads {formatKm(distance.truth.value)}. That is a difference of{' '}
              {formatKm(distance.differenceKm)}. Both are shown as recorded — neither has been
              adjusted to match the other, and this page does not say which is right.
            </div>
          ) : distance.comparisonUnavailableBecause ? (
            <div className="v360-note">
              <strong>No comparison available.</strong> {distance.comparisonUnavailableBecause}
            </div>
          ) : null}

          {distance.coverageNote ? (
            <div className="v360-note">
              <strong>
                {formatKm(distance.oursOutsideTruthKm)} of our distance has no odometer window.
              </strong>{' '}
              {distance.coverageNote}
            </div>
          ) : null}

          <div className="v360-note">
            <strong>One km/L on this page.</strong> {kpl.singleSourceNote}
          </div>

          <div className="v360-card-head">
            <p className="v360-card-title">Contract kilometres per lane</p>
            <span className="v360-card-lede">Source: {sap.sourceLabel}</span>
          </div>

          {sap.hasAny ? (
            <>
              {sap.multiple.length > 0 ? (
                <div className="v360-note v360-note--warn">
                  <strong>
                    {sap.multiple.length} lane{sap.multiple.length === 1 ? '' : 's'} carry more than
                    one value.
                  </strong>{' '}
                  Every value the sheet lists is shown. They are not averaged here, and this page
                  does not edit them.
                </div>
              ) : null}
              <p className="v360-card-lede">{sap.scopeNote}</p>
              <table className="v360-table">
                <thead>
                  <tr>
                    <th>Lane</th>
                    <th className="is-num">SAP km</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {sap.lanes.map((lane) => (
                    <tr key={lane.lane}>
                      <td>{lane.lane}</td>
                      <td className="is-num">
                        {lane.values.length ? lane.values.join(' / ') : '—'}
                      </td>
                      <td>
                        {lane.listedWithoutSap
                          ? 'Sheet lists this lane with no SAP'
                          : lane.multiple
                            ? 'More than one value on the sheet'
                            : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <EmptyState
              title="No SAP sheet for this organization"
              hint="This card will show BD's contract kilometres for each lane, as the org's own sheet lists them. This organization has no SAP sheet loaded, so there is nothing to show — and nothing on this page will invent a lane value to fill the space."
            />
          )}
        </section>
      </div>
    </PanelErrorBoundary>
  );
}
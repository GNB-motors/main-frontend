import { useMemo } from 'react';

/**
 * KPI totals and per-tab counts for the fuel comparison screen.
 *
 * Two different scopes live on this page and they are never mixed:
 *   - the tab counts come from the telematics sync status — the whole fuel audit
 *   - the litres totals come from the intervals loaded on screen
 * When the sync status is missing, every count is `null` (unknown) and never a
 * confident 0; the caller shows those as "—" with the reason beside them.
 */
const useComparisonMetrics = (records, status, { loaded = true } = {}) => {
  // Aggregate KPI Metrics
  const kpiMetrics = useMemo(() => {
    const rows = records || [];
    let totalBilled = 0;
    let totalTelematics = 0;
    let billedCount = 0;
    let telematicsCount = 0;
    let withoutTelematics = 0;

    rows.forEach((r) => {
      const billed = Number(r.billFuelConsumed);
      if (r.billFuelConsumed != null && Number.isFinite(billed)) {
        totalBilled += billed;
        billedCount += 1;
      }
      // A row with no telematics fuel (status NO_DATA) is left out of the
      // telematics total — it contributes nothing and it is counted as skipped.
      const tele = Number(r.fleetEdgeFuelConsumed);
      const hasTele =
        r.status !== 'NO_DATA' && r.fleetEdgeFuelConsumed != null && Number.isFinite(tele);
      if (hasTele) {
        totalTelematics += tele;
        telematicsCount += 1;
      } else {
        withoutTelematics += 1;
      }
    });

    const auditClean =
      status?.completed != null && status?.flagged != null
        ? Math.max(0, status.completed - status.flagged)
        : null;

    return {
      // No intervals on screen means there is nothing to total — not zero litres.
      // Same when no loaded row carries the figure at all: "—", never ₹0.
      totalBilled: loaded && rows.length && billedCount ? totalBilled : null,
      totalTelematics: loaded && rows.length && telematicsCount ? totalTelematics : null,
      loadedCount: rows.length,
      // Intervals left out of the telematics total — the totals say how many.
      withoutDataCount: withoutTelematics,
      flaggedCount: status?.flagged ?? null,
      cleanCount: auditClean,
      pendingCount: status?.needsAction ?? null,
    };
  }, [records, status, loaded]);

  // Tab counts — one source (the sync status), one window (the whole audit).
  const tabCounts = useMemo(
    () => ({
      all: status?.total ?? null,
      flagged: status?.flagged ?? null,
      review: status?.needsAction ?? null,
      clean:
        status?.completed != null && status?.flagged != null
          ? Math.max(0, status.completed - status.flagged)
          : null,
    }),
    [status],
  );

  return { kpiMetrics, tabCounts };
};

export default useComparisonMetrics;

import { haversineKm } from './geoMath.js';

/* Pure presentation for the map's "known vs missing" split.
 *
 * The backend already decides which legs are ground we did not observe (it owns
 * the org's learned cuts — this file never invents a distance). All this module
 * does is turn that verdict into something a human can read:
 *
 *   - `runs`  — solid polylines over observed fixes, unchanged.
 *   - `gaps`  — dashed connectors between two observed fixes, WITH the reason
 *                we know the ground between them is missing.
 *
 * Two rules this file exists to enforce:
 *   1. A gap never becomes geometry. No interpolation, no smoothing, no arc
 *      through the middle — the two endpoints are the whole story.
 *   2. A gap is textually distinct from a segment everywhere it appears, so a
 *      reader is never left guessing which one they are looking at.
 *
 * No React, no google maps: everything here is plain data, which is why it can
 * be tested directly. */

/** Why we believe the ground between two fixes is missing. */
export const GAP_REASONS = {
  inter_trip: 'between two trips',
  signal_silence: 'no fixes reported while moving',
  long_leg: 'longer straight leg than this fleet normally covers',
  long_silence: 'longer silence than this fleet normally takes',
};

export const gapReasonText = (reason) => GAP_REASONS[reason] || 'no fixes reported';

/** Meters → a short, honest distance. Never rounded to something we did not measure. */
export function formatGapDistance(meters) {
  if (meters == null || !Number.isFinite(meters)) return 'unknown distance';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/** Milliseconds → "1 h 05 m" / "42 m". Rendering only; never used as a cut. */
export function formatGapDuration(ms) {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return null;
  if (ms < 60000) return '<1 m';
  const mins = Math.round(ms / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')} m` : `${m} m`;
}

/**
 * The sentence shown on the map and in the list. It always says "missing" —
 * never "route", never "path", never anything that reads as a road we drove.
 */
export function gapDescription(gap) {
  const parts = ['Missing stretch', formatGapDistance(gap.meters)];
  const dur = formatGapDuration(gap.durationMs);
  if (dur) parts.push(`no fixes for ${dur}`);
  parts.push(gapReasonText(gap.reason));
  return parts.join(' · ');
}

/** Short badge text for the map marker. */
export const gapBadgeLabel = () => '?';

/**
 * Split an ordered trail payload into observed runs and gaps.
 *
 * `points` is the backend's trail payload: each fix carries `gap` (the leg INTO
 * this fix crosses unobserved ground) and `gapReason`. A fix that closes a gap
 * is itself observed, so it opens the next run — dropping it would leave a
 * second, invisible hole where the first one ended.
 */
export function splitTrailIntoRuns(points) {
  const runs = [];
  const gaps = [];
  if (!Array.isArray(points) || points.length === 0) return { runs, gaps };

  let run = null;
  let prev = null;
  const flush = () => {
    if (run && run.coords.length >= 2) runs.push(run);
    run = null;
  };

  points.forEach((p) => {
    if (p?.latitude == null || p?.longitude == null) return;
    const tid = p.tripId != null ? String(p.tripId) : null;
    if (p.gap && prev) {
      flush();
      gaps.push({
        from: { lat: prev.latitude, lng: prev.longitude },
        to: { lat: p.latitude, lng: p.longitude },
        // The payload already measured it; re-measuring would only ever
        // disagree with the number we are about to show the user.
        meters: p.gapMeters ?? haversineKm([prev.latitude, prev.longitude], [p.latitude, p.longitude]) * 1000,
        durationMs: p.gapDurationMs ?? null,
        reason: p.gapReason || null,
        tripId: tid,
      });
      run = { tripId: tid, coords: [] };
    } else if (run == null || run.tripId !== tid) {
      flush();
      run = { tripId: tid, coords: [] };
    }
    run.coords.push({ lat: p.latitude, lng: p.longitude });
    prev = p;
  });
  flush();
  return { runs, gaps };
}

/**
 * A dashed stroke. Google Maps draws a polyline icon per repeat, which is the
 * only way to make a missing stretch look different from a driven one without
 * changing its shape — the line still joins the same two endpoints, it just
 * admits it does not know what is in between.
 */
export function gapPolylineOptions(color) {
  return {
    strokeColor: color,
    strokeOpacity: 0.9,
    strokeWeight: 3,
    zIndex: 5,
    clickable: false,
    icons: [
      {
        icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, scale: 3 },
        offset: '0',
        repeat: '14px',
      },
    ],
  };
}

/** Midpoint of a gap, used to place the "?" badge. */
export function gapMidpoint(gap) {
  if (!gap?.from || !gap?.to) return null;
  return { lat: (gap.from.lat + gap.to.lat) / 2, lng: (gap.from.lng + gap.to.lng) / 2 };
}

/* ── The fleet "today's routes" layer ─────────────────────────────────────
 * Payload shape: { from, to, truncated, totalCount, simplifyMeters, gapProfile,
 *                   vehicleCount, vehicles: [{ registrationNumber, pointCount,
 *                     segments: [{ tripId, coords }], gaps: [...] }] }          */

/**
 * Normalize the today-routes payload into flat draw lists.
 *
 * Two separate lists on purpose: solid `lines` for observed ground, dashed
 * `gapLines` for the bridges. A caller that merges them into one polyline is
 * drawing a road across ground nobody drove, which is the exact failure this
 * layer exists to prevent.
 */
export function todayRoutesToLayer(payload, colorForIndex) {
  const vehicles = Array.isArray(payload?.vehicles) ? payload.vehicles : [];
  const lines = [];
  const gapLines = [];
  let gapCount = 0;

  vehicles.forEach((v, vi) => {
    const color = colorForIndex(vi);
    (Array.isArray(v.segments) ? v.segments : []).forEach((s, si) => {
      const coords = (Array.isArray(s.coords) ? s.coords : [])
        .filter((c) => c?.lat != null && c?.lng != null)
        .map((c) => ({ lat: c.lat, lng: c.lng }));
      if (coords.length < 2) return;
      lines.push({
        key: `${v.registrationNumber}-seg-${s.tripId ?? 'none'}-${si}`,
        registrationNumber: v.registrationNumber,
        tripId: s.tripId ?? null,
        color,
        coords,
      });
    });
    (Array.isArray(v.gaps) ? v.gaps : []).forEach((g, gi) => {
      if (!g?.to) return;
      gapLines.push({
        key: `${v.registrationNumber}-gap-${gi}`,
        registrationNumber: v.registrationNumber,
        color,
        from: g.from || null,
        to: g.to,
        meters: g.meters ?? null,
        durationMs: g.durationMs ?? null,
        reason: g.reason || null,
      });
      gapCount += 1;
    });
  });

  return {
    lines,
    gapLines,
    summary: {
      vehicleCount: vehicles.length,
      segmentCount: lines.length,
      gapCount,
      truncated: payload?.truncated === true,
      totalCount: payload?.totalCount ?? null,
      simplifyMeters: payload?.simplifyMeters ?? null,
      // null = nothing has been measured for this org yet. The UI says so out
      // loud instead of quietly falling back to a distance of its own.
      gapProfile: payload?.gapProfile ?? null,
    },
  };
}

/** One-line honest summary for the rail list header. */
export function describeLayer(summary) {
  if (!summary || !summary.vehicleCount) return 'No routes recorded today.';
  const bits = [
    `${summary.vehicleCount} vehicle${summary.vehicleCount === 1 ? '' : 's'}`,
    `${summary.segmentCount} stretch${summary.segmentCount === 1 ? '' : 'es'} observed`,
  ];
  if (summary.gapCount > 0) bits.push(`${summary.gapCount} missing`);
  if (summary.truncated) bits.push('partial — point cap hit');
  return bits.join(' · ');
}
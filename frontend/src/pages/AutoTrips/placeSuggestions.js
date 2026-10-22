/**
 * Place suggestions — pure helpers for the trip / schedule place picker.
 * No React, no I/O, so the ranking labels are testable on their own.
 *
 * The server does the ranking (exact-prefix name match, then distance to the
 * map viewport, then stoppage frequency, then confidence). What lives here is
 * how a ranked record is *shown*: the confidence badge, the "why this one"
 * hint, and the duplicate warning when a pin lands inside the org's learned
 * cap of a place that already exists.
 *
 * B6, and the reason this file is careful about tone: the confidence is a
 * SHADOW measurement. It is computed nightly per org from that org's own
 * stoppages (the server learns the circle and the cut; there is no shared
 * threshold for this file to mirror), and no ledger metric has been MATCH for
 * it. So the picker still offers every place it always did — a shadow flag is
 * not allowed to remove an option from a live form — and the badge says out
 * loud that the number is shadow.
 */

/**
 * Does the picker ask the server for low-confidence places? Always yes.
 *
 * The flag is shadow until the owner decides otherwise on evidence, and the
 * cost of being wrong is asymmetric: showing a place a manager did not want
 * costs one extra click, hiding a real plant from a scheduler costs a trip
 * plan that silently points at the wrong pin.
 */
export function pickerVisibility() {
  return {
    includeLowConfidence: true,
    reason:
      'lowConfidence is a SHADOW measurement; a shadow flag may never remove an option from a live form',
  };
}

/**
 * Turn a server suggestion into a `{ value, label }` pair for the select, and
 * keep the confidence fields around so the trigger can show a badge.
 *
 * The label keeps the visit count because "how busy is this place" is what
 * actually tells a scheduler whether they picked the right pin.
 */
export function toPickOption(site) {
  const name = site?.name || site?.key || 'Unnamed place';
  const visits = site?.visitCount ?? 0;
  const suffix = visits > 0 ? ` · ${visits} visit${visits === 1 ? '' : 's'}` : '';
  return {
    id: site?.id,
    label: `${name}${suffix}`,
    name,
    visitCount: visits,
    confidence: typeof site?.confidence === 'number' ? site.confidence : null,
    lowConfidence: site?.lowConfidence === true,
    confidenceSource: site?.confidenceSource ?? null,
    confidenceCut: typeof site?.confidenceCut === 'number' ? site.confidenceCut : null,
    confidenceRadiusM: typeof site?.confidenceRadiusM === 'number' ? site.confidenceRadiusM : null,
    stoppageCount: site?.stoppageCount ?? null,
    confidentStoppageCount:
      typeof site?.confidentStoppageCount === 'number' ? site.confidentStoppageCount : null,
    prefixMatch: site?.prefixMatch === true,
    siteType: site?.siteType ?? null,
  };
}

/** Map a ranked suggestion list straight to select options. */
export function toPickOptions(sites = []) {
  return sites.filter((s) => s?.id).map(toPickOption);
}

/**
 * Confidence badge text.
 *
 * There is deliberately no good/fair split at a fixed half here — be#211's
 * frontend had `LOW_CONFIDENCE_CUTOFF = 0.5` mirroring a server constant, and
 * both are gone. The server tells us which side of ITS OWN LEARNED CUT this
 * place fell on (`lowConfidence`), so the badge reports that verdict and the
 * number behind it, and names itself shadow.
 *
 * `null` confidence means the score has not been computed yet — say so rather
 * than pretending the place is 0% confident.
 */
export function confidenceBadge(site) {
  if (!site) return null;
  const shadow = site.confidenceSource === 'SHADOW';
  const score = typeof site.confidence === 'number' ? site.confidence : null;
  if (score === null) {
    return {
      tone: 'unknown',
      label: 'Not scored yet',
      detail: 'Confidence has not been computed for this place',
    };
  }
  const pct = Math.round(score * 100);
  const circle =
    typeof site.confidenceRadiusM === 'number'
      ? ` inside this org’s learned ${site.confidenceRadiusM} m circle`
      : '';
  if (site.lowConfidence === true) {
    return {
      tone: 'shadow-low',
      label: `Shadow score: ${pct}%${shadow ? ' (below this org’s learned cut)' : ''}`,
      detail:
        `${site.confidentStoppageCount ?? 0} of ${site.stoppageCount ?? 0} stoppages sit` +
        `${circle}. Still offered — nothing is hidden on a shadow score yet.`,
    };
  }
  return {
    tone: shadow ? 'shadow' : 'good',
    label: `Shadow score: ${pct}%${shadow ? ' of stoppages' : ''}`,
    detail:
      `This org’s learned cut is ${site.confidenceCut ?? '—'}; ${pct}% is above it. ` +
      'Measurement only — it does not change what the picker shows.',
  };
}

/**
 * The one-line reason a suggestion is where it is in the list. Mirrors the
 * server's tier order so the UI never claims a different winner than the API
 * picked.
 */
export function rankReason(site, { typed = '' } = {}) {
  if (!site) return '';
  const name = (site.name || site.key || '').toLowerCase();
  const q = typed.trim().toLowerCase();
  if (q && name.startsWith(q)) return `Starts with “${typed.trim()}”`;
  if (site.prefixMatch) return 'Name matches';
  if (site.visitCount > 0) return `${site.visitCount} stoppages for this org`;
  return 'No recorded stoppages yet';
}

/**
 * Duplicate warning for a dropped pin. `nearby` is the server's
 * `/sites/nearby` answer; anything in it is inside the org's own σc-derived
 * cap, so a new record created here would very likely be a duplicate of one of
 * them.
 *
 * Returns `null` when there is nothing worth warning about — an empty nearby
 * list, or only a single place that is already the one being edited.
 */
export function duplicateWarning(nearby, { excludeId = null } = {}) {
  const items = (nearby?.items || []).filter(
    (s) => s?.id && s.id !== excludeId && s.status !== 'REJECTED',
  );
  if (!items.length) return null;
  const nearest = items[0];
  const others = items.length - 1;
  const what =
    items.length === 1
      ? `“${nearest.name}” is already ${Math.round(nearest.distanceM)} m away`
      : `“${nearest.name}” is ${Math.round(nearest.distanceM)} m away, plus ${others} more`;
  return {
    tone: 'warn',
    headline: 'Possible duplicate',
    detail: `${what}, inside this org’s learned ${Math.round(nearby?.radiusM ?? 0)} m cap. Merging is cheaper than a second record nobody notices.`,
    candidates: items,
  };
}
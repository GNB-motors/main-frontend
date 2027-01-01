/** Duration shares are independent of fuel rates and pricing coverage. */
export function idlingDuration(events) {
  let minutes = 0;
  let excess = 0;
  let short = 0;
  let normal = 0;
  let complete = true;
  for (const event of events) {
    if (
      event.durationBasis === 'IGNITION' ||
      ['UNKNOWN', 'PARKING'].includes(event.consumptionBasis)
    )
      continue;
    const value = event.durationMin;
    if (value == null || value === '' || !Number.isFinite(Number(value)) || Number(value) < 0) {
      complete = false;
      continue;
    }
    const duration = Number(value);
    minutes += duration;
    if (event.legitimacy === 'excess') excess += duration;
    else if (event.legitimacy === 'short') short += duration;
    else if (['legit', 'refuel', 'normal'].includes(event.legitimacy)) normal += duration;
  }
  const share = (value) => (complete && minutes > 0 ? value / minutes : null);
  return {
    excessShare: share(excess),
    // Stops under the org's idle limit.
    shortShare: share(short),
    normalShare: share(normal),
    unknownShare: share(minutes - excess - short - normal),
  };
}

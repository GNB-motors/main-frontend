const K = 3; // the palette's three all-pairs-safe hues cap a scatter at three groups
const MIN_KM = 100; // below this a few litres either way swing km/L wildly
const MIN_TRUCKS = 8;
const ITERATIONS = 50;
const FAR_SD = 3.5; // robust standard deviations (MAD × 1.4826) from the group's median km/L
const MIN_GAP_KMPL = 0.3; // a very tight group never flags a truck a few decimals off

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const sd = (list, m) => Math.sqrt(mean(list.map((v) => (v - m) ** 2))) || 1;
const quantile = (sorted, q) => {
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  return sorted[lo] + (sorted[Math.ceil(at)] - sorted[lo]) * (at - lo);
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * k-means (k = 3) of the trucks on km/L and distance, both standardised so
 * neither unit dominates. Seeds are fixed (the km/L sixths), so the same data
 * always gives the same groups. A truck is an outlier when its km/L is far
 * from its own group's: more than 3.5 robust standard deviations from the
 * group's median, and at least 0.3 km/L away.
 */
export default function telematicsClusters(rows) {
  const all = (Array.isArray(rows) ? rows : []).filter(
    (r) => finite(r.kmPerL) && r.kmPerL > 0 && finite(r.odometerKm),
  );
  const used = all.filter((r) => r.odometerKm >= MIN_KM);
  const excluded = all.length - used.length;
  if (used.length < MIN_TRUCKS) {
    return {
      groups: used.length
        ? [
            {
              id: 0,
              size: used.length,
              kmPerL: mean(used.map((r) => r.kmPerL)),
              km: mean(used.map((r) => r.odometerKm)),
            },
          ]
        : [],
      points: used.map((r) => ({ ...r, group: 0, outlier: false })),
      excluded,
    };
  }
  const yMean = mean(used.map((r) => r.kmPerL));
  const xMean = mean(used.map((r) => r.odometerKm));
  const ySd = sd(
    used.map((r) => r.kmPerL),
    yMean,
  );
  const xSd = sd(
    used.map((r) => r.odometerKm),
    xMean,
  );
  const z = used.map((r) => [(r.odometerKm - xMean) / xSd, (r.kmPerL - yMean) / ySd]);

  const byKmpl = z.map((p, i) => i).sort((a, b) => z[a][1] - z[b][1]);
  let centres = [1 / 6, 1 / 2, 5 / 6].map((q) => z[byKmpl[Math.floor(q * (byKmpl.length - 1))]]);
  let assign = [];
  for (let it = 0; it < ITERATIONS; it += 1) {
    const next = z.map((p) => {
      let best = 0;
      for (let c = 1; c < K; c += 1) if (dist(p, centres[c]) < dist(p, centres[best])) best = c;
      return best;
    });
    const settled = next.every((c, i) => c === assign[i]);
    assign = next;
    centres = centres.map((old, c) => {
      const members = z.filter((_, i) => assign[i] === c);
      return members.length
        ? [mean(members.map((m) => m[0])), mean(members.map((m) => m[1]))]
        : old;
    });
    if (settled) break;
  }

  // Odd = km/L far from the truck's OWN group (robust: median and MAD), so a
  // tight group makes a modest gap stand out and a loose one does not.
  const spread = centres.map((_, c) => {
    const own = used
      .filter((_, i) => assign[i] === c)
      .map((r) => r.kmPerL)
      .sort((a, b) => a - b);
    if (!own.length) return { mid: 0, mad: 0 };
    const mid = quantile(own, 0.5);
    const dev = own.map((v) => Math.abs(v - mid)).sort((a, b) => a - b);
    return { mid, mad: 1.4826 * quantile(dev, 0.5) };
  });
  const isFar = (r, c) => {
    const gap = Math.abs(r.kmPerL - spread[c].mid);
    return gap >= MIN_GAP_KMPL && gap > FAR_SD * spread[c].mad;
  };

  // Name groups by their trucks' real averages; lowest km/L first, ids follow.
  const raw = centres
    .map((_, c) => {
      const members = used.filter((_, i) => assign[i] === c);
      return members.length
        ? {
            c,
            size: members.length,
            kmPerL: mean(members.map((r) => r.kmPerL)),
            km: mean(members.map((r) => r.odometerKm)),
          }
        : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.kmPerL - b.kmPerL);
  const idOf = new Map(raw.map((g, i) => [g.c, i]));
  return {
    groups: raw.map((g, i) => ({ id: i, size: g.size, kmPerL: g.kmPerL, km: g.km })),
    points: used.map((r, i) => ({
      ...r,
      group: idOf.get(assign[i]),
      outlier: isFar(r, assign[i]),
    })),
    excluded,
  };
}

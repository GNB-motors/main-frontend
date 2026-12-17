const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/** Round axis bounds and ticks (1, 2, 2.5, 4, 5 × 10ⁿ steps) that cover [lo, hi]. */
export default function scatterTicks(lo, hi, count = 5) {
  if (!finite(lo) || !finite(hi)) return { min: 0, max: 1, ticks: [0, 1] };
  let a = Math.min(lo, hi);
  let b = Math.max(lo, hi);
  if (a === b) {
    a -= Math.abs(a) * 0.5 || 1;
    b += Math.abs(b) * 0.5 || 1;
  }
  const raw = (b - a) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 4, 5, 10].map((m) => m * power).find((s) => s >= raw);
  const min = Math.floor(a / step) * step;
  const max = Math.ceil(b / step) * step;
  const ticks = [];
  for (let v = min; v <= max + step / 2; v += step) ticks.push(Number(v.toFixed(10)));
  return { min, max, ticks };
}

import { useId, useState } from 'react';
import DataTooltip from '@/components/ui/DataTooltip';
import scatterTicks from '../scatterTicks';
import useElementWidth from '../useElementWidth';

const M = { top: 16, right: 24, bottom: 44, left: 56 };
const LABEL_H = 12;
const CHAR_W = 6.4; // 11px DM Mono; close enough to keep labels from overlapping

const tick = (v) => (Math.abs(v) >= 1000 ? v.toLocaleString('en-IN') : String(v));

/** Greedy label placement: a label that would overlap one already placed is left to the tooltip. */
function placeLabels(points, sx, sy, right) {
  const boxes = [];
  const placed = [];
  for (const p of points) {
    const x = sx(p.x);
    const y = sy(p.y);
    const width = p.label.length * CHAR_W;
    const flip = x + width + 14 > right;
    const x0 = flip ? x - 11 - width : x + 11;
    const box = { x0, x1: x0 + width, y0: y - LABEL_H / 2 - 1, y1: y + LABEL_H / 2 + 1 };
    if (boxes.some((b) => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0))
      continue;
    boxes.push(box);
    placed.push({
      id: p.id,
      text: p.label,
      x: flip ? x - 11 : x + 11,
      y: y + 4,
      anchor: flip ? 'end' : 'start',
    });
  }
  return placed;
}

function LegendMark({ shape, cls }) {
  return (
    <svg width="12" height="12" aria-hidden="true">
      {shape === 'ring' ? (
        <circle cx="6" cy="6" r="4" className="tmil-dot tmil-dot--ring-key" />
      ) : shape === 'line' ? (
        <line x1="1" y1="6" x2="11" y2="6" className="tmil-ref" />
      ) : (
        <circle cx="6" cy="6" r="4.5" className={`tmil-dot ${cls}`} />
      )}
    </svg>
  );
}

/**
 * One scatter, one dot per truck. Outliers carry a dark ring and their plate,
 * so they read without colour. `compact` draws a small multiple: a shared
 * `domain` keeps panels comparable and `refY` marks the panel's median. Drawn
 * at the plot's real pixel width so text stays at design size.
 */
export default function TelematicsScatter({
  title,
  subtitle,
  xLabel,
  yLabel,
  points,
  legend = [],
  band = null, // { ratio0, ratio1 }: the wedge around y = x
  sameScale = false,
  domain = null, // { x: [min, max], y: [min, max] }: shared by small multiples
  refY = null, // { y, label }: a horizontal reference, e.g. the model's median
  compact = false,
}) {
  const [hover, setHover] = useState(null);
  const clipId = `tmil-clip-${useId().replace(/:/g, '')}`;
  const [plotRef, measured] = useElementWidth(880);
  const W = Math.max(360, measured);
  const H = compact
    ? Math.round(Math.min(240, Math.max(190, W * 0.55)))
    : Math.round(Math.min(460, Math.max(300, W * 0.4)));
  const plotW = W - M.left - M.right;
  const plotH = H - M.top - M.bottom;

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1] = domain ? domain.x : [Math.min(...xs), Math.max(...xs)];
  const [y0, y1] = domain ? domain.y : [Math.min(...ys), Math.max(...ys)];
  const xAxis = sameScale
    ? scatterTicks(0, Math.max(...xs, ...ys), 5)
    : scatterTicks(x0, x1, compact ? 4 : 6);
  const yAxis = sameScale ? xAxis : scatterTicks(y0, y1, compact ? 4 : 5);
  const sx = (v) => M.left + ((v - xAxis.min) / (xAxis.max - xAxis.min)) * plotW;
  const sy = (v) => M.top + plotH - ((v - yAxis.min) / (yAxis.max - yAxis.min)) * plotH;

  // Ordinary dots first, outliers on top so the cloud never hides them.
  const order = [...points].sort((a, b) => Number(a.outlier) - Number(b.outlier));
  const labels = placeLabels(order.filter((p) => p.labelled).reverse(), sx, sy, W - M.right);
  const active = hover ? points.find((p) => p.id === hover) : null;

  return (
    <section className={compact ? 'tmil-panel' : 'tmil-chart'} aria-label={title}>
      <div className="tmil-chart-head">
        {compact ? <h4>{title}</h4> : <h3>{title}</h3>}
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {legend.length ? (
        <ul className="tmil-legend">
          {legend.map((item) => (
            <li key={item.key}>
              <LegendMark shape={item.shape} cls={item.cls} />
              {item.label}
              {item.count != null ? <span>{item.count}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="tmil-plot" ref={plotRef}>
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          role="group"
          aria-label={`${title}. One dot per truck: ${xLabel} across, ${yLabel} up. Ringed dots carry their plate and sit far from the rest.`}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={M.left} y={M.top} width={plotW} height={plotH} />
            </clipPath>
          </defs>
          {yAxis.ticks.map((v) => (
            <g key={`y${v}`}>
              <line x1={M.left} x2={W - M.right} y1={sy(v)} y2={sy(v)} className="tmil-grid" />
              <text x={M.left - 10} y={sy(v) + 3.5} textAnchor="end" className="tmil-tick">
                {tick(v)}
              </text>
            </g>
          ))}
          {xAxis.ticks.map((v) => (
            <g key={`x${v}`}>
              <line x1={sx(v)} x2={sx(v)} y1={M.top} y2={M.top + plotH} className="tmil-grid" />
              <text x={sx(v)} y={M.top + plotH + 18} textAnchor="middle" className="tmil-tick">
                {tick(v)}
              </text>
            </g>
          ))}
          <text x={M.left + plotW / 2} y={H - 6} textAnchor="middle" className="tmil-axis">
            {xLabel}
          </text>
          <text
            transform={`translate(14 ${M.top + plotH / 2}) rotate(-90)`}
            textAnchor="middle"
            className="tmil-axis"
          >
            {yLabel}
          </text>
          <g clipPath={`url(#${clipId})`}>
            {band ? (
              <>
                <polygon
                  className="tmil-band"
                  points={[
                    [0, 0],
                    [xAxis.max, xAxis.max * band.ratio1],
                    [xAxis.max, xAxis.max * band.ratio0],
                  ]
                    .map(([x, y]) => `${sx(x)},${sy(y)}`)
                    .join(' ')}
                />
                <line
                  x1={sx(0)}
                  y1={sy(0)}
                  x2={sx(xAxis.max)}
                  y2={sy(xAxis.max)}
                  className="tmil-ref"
                />
              </>
            ) : null}
            {refY ? (
              <line
                x1={M.left}
                x2={W - M.right}
                y1={sy(refY.y)}
                y2={sy(refY.y)}
                className="tmil-median"
              />
            ) : null}
          </g>
          {order.map((p) => (
            <g
              key={p.id}
              tabIndex={0}
              role="img"
              aria-label={`${p.label}: ${p.value}${p.details.length ? `, ${p.details.join(', ')}` : ''}`}
              className="tmil-hit"
              onMouseEnter={() => setHover(p.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(p.id)}
              onBlur={() => setHover(null)}
            >
              <circle cx={sx(p.x)} cy={sy(p.y)} r={12} className="tmil-hit-area" />
              <circle
                cx={sx(p.x)}
                cy={sy(p.y)}
                r={p.outlier ? 6.5 : 4.5}
                className={`tmil-dot ${p.cls}${p.outlier ? ' tmil-dot--outlier' : ''}${hover === p.id ? ' is-hover' : ''}`}
              />
            </g>
          ))}
          {refY ? (
            <text x={W - M.right} y={sy(refY.y) - 5} textAnchor="end" className="tmil-median-label">
              {refY.label}
            </text>
          ) : null}
          {labels.map((l) => (
            <text key={`l${l.id}`} x={l.x} y={l.y} textAnchor={l.anchor} className="tmil-dot-label">
              {l.text}
            </text>
          ))}
        </svg>
        {active ? (
          <DataTooltip
            aria-hidden="true"
            className={`tmil-tip${sx(active.x) > W / 2 ? ' tmil-tip--end' : ''}`}
            style={{ left: sx(active.x), top: sy(active.y) }}
            label={active.label}
            value={active.value}
            details={active.details}
          />
        ) : null}
      </div>
    </section>
  );
}

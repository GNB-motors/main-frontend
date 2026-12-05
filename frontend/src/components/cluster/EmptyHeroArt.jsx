/**
 * The larger "nothing yet" scene for a page or a whole section (EmptyState,
 * variant "page"): an isometric tile with a sheet under a magnifier, a stack of
 * record cards and arrows bringing data in. Brand blues with one red accent;
 * SVG takes literal colours, so these are the --ui-* token values.
 */
import { useId } from 'react';

const CARD_ROWS = [0, 30, 60];

export default function EmptyHeroArt({ width = 300 }) {
  // Gradient ids must be unique per instance: two empty states on one page share a document.
  const uid = useId().replace(/:/g, '');
  const glow = `esHeroGlow${uid}`;
  const lens = `esHeroLens${uid}`;
  return (
    <svg
      width={width}
      height={(width * 230) / 360}
      viewBox="0 0 360 230"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#121214" stopOpacity=".05" />
          <stop offset="1" stopColor="#121214" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={lens} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef1ff" />
          <stop offset="1" stopColor="#d3dcfc" />
        </linearGradient>
      </defs>
      <circle cx="96" cy="46" r="56" fill={`url(#${glow})`} />

      {/* the tile */}
      <path d="M180 74l150 78-150 78-150-78Z" fill="#f4f6ff" />
      <path d="M30 152l150 78v5L30 157Z" fill="#e8ecfd" />
      <path d="M330 152l-150 78v5l150-78Z" fill="#dde3fb" />

      {/* a sheet lying on the tile */}
      <path d="M96 140l64-34 56 30-64 34Z" fill="#ffffff" stroke="#dfdfe2" />
      <path
        d="M118 140l40-21M128 146l40-21M138 151l26-14"
        stroke="#dfe5fd"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* the magnifier over it */}
      <ellipse cx="200" cy="191" rx="34" ry="9" fill="#121214" fillOpacity=".06" />
      <path d="M201 128l26 30" stroke="#2646be" strokeWidth="11" strokeLinecap="round" />
      <path d="M201 128l26 30" stroke="#4469f0" strokeWidth="6" strokeLinecap="round" />
      <circle cx="176" cy="102" r="33" fill={`url(#${lens})`} stroke="#4469f0" strokeWidth="9" />
      <circle cx="176" cy="102" r="33" stroke="#2646be" strokeWidth="2" />
      <path d="M160 93a19 19 0 0 1 15-12" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />

      {/* record cards standing on the right */}
      {CARD_ROWS.map((dy) => (
        <g key={dy} transform={`translate(0 ${dy})`}>
          <path d="M262 60l48 26v18l-48-26Z" fill="#ffffff" stroke="#dfdfe2" />
          <path d="M268 70l7 4v6l-7-4Z" fill="#4469f0" />
          <path d="M281 79l22 12" stroke="#dfdfe2" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}

      {/* data on its way */}
      <path
        d="M270 18v18m-4-5 4 5 4-5"
        stroke="#9fb3f7"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M284 26v20m-4-5 4 5 4-5"
        stroke="#dd3030"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M298 20v18m-4-5 4 5 4-5"
        stroke="#4469f0"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* a place pin on the left */}
      <ellipse cx="92" cy="170" rx="14" ry="4" fill="#121214" fillOpacity=".07" />
      <path d="M92 168c-11-14-16-22-16-29a16 16 0 0 1 32 0c0 7-5 15-16 29Z" fill="#dd3030" />
      <circle cx="92" cy="139" r="6" fill="#ffffff" />
    </svg>
  );
}

/**
 * The small "nothing here" picture for tables and cards: a sheet with a
 * question bubble (EmptyState, variant "table"). Brand blues only; SVG takes
 * literal colours, so these are the --ui-* token values.
 */
export default function EmptySpotArt({ size = 88 }) {
  return (
    <svg
      width={size}
      height={(size * 80) / 96}
      viewBox="0 0 96 80"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="60" cy="76" rx="26" ry="3" fill="#121214" fillOpacity=".05" />
      <path d="M46 6h24l12 12v50a4 4 0 0 1-4 4H46a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4Z" fill="#dfe5fd" />
      <path d="M70 6l12 12h-8a4 4 0 0 1-4-4V6Z" fill="#2a4fd6" />
      <path
        d="M82 50v18a4 4 0 0 1-4 4H58"
        stroke="#2a4fd6"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M52 30h18M52 37h22M52 44h14"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="36" cy="30" r="15" fill="#ececf1" />
      <path d="M44 41l7 8-10-4Z" fill="#ececf1" />
      <path
        d="M47.5 21.5A15 15 0 0 1 45 42l6 7-9-3.6"
        stroke="#2a4fd6"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M31.6 26.6a4.6 4.6 0 1 1 6.4 4.2c-1.4.6-2 1.5-2 3v.8"
        stroke="#2a4fd6"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="36" cy="39.4" r="1.6" fill="#2a4fd6" />
      <path
        d="M17 13l6 4.4M12.5 22.5l7.5 1M24 6.5l3.6 6.3"
        stroke="#4469f0"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Side view of the truck, for the models that have no 3D assembly. */
export default function TruckIllustration({ reg, axles, fuelPercent }) {
  // One visible wheel per axle in side elevation. Unknown configuration stays illustrative.
  const count = axles || 2;
  const rear = Array.from({ length: count - 1 }, (_, index) =>
    count <= 3 ? 130 + index * 64 : 80 + index * (340 / Math.max(1, count - 2)),
  );
  return (
    <svg
      viewBox="0 0 680 230"
      role="img"
      aria-label={
        axles ? `${axles}-axle truck, ${reg}` : `Illustrative truck, axle count unavailable, ${reg}`
      }
    >
      <ellipse cx="330" cy="206" rx="300" ry="9" fill="#121214" fillOpacity=".06" />
      <line x1="0" y1="200" x2="680" y2="200" stroke="#dfdfe2" />
      <rect
        x="40"
        y="44"
        width="420"
        height="114"
        rx="6"
        fill="#fff"
        stroke="#c6c6c9"
        strokeWidth="1.5"
      />
      {Array.from({ length: 16 }, (_, index) => (
        <line
          key={index}
          x1={58 + index * 25}
          y1="50"
          x2={58 + index * 25}
          y2="152"
          stroke="#ececee"
          strokeWidth="1.5"
        />
      ))}
      <rect x="40" y="44" width="420" height="10" rx="5" fill="#ececee" />
      <path
        d="M470 62 H566 Q586 62 596 82 L626 132 Q632 142 632 152 V170 H470 Z"
        fill="#fff"
        stroke="#93939a"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M520 74 H562 Q574 74 580 86 L604 128 H520 Z"
        fill="#4469f01f"
        stroke="#b9c6f5"
        strokeWidth="1.2"
      />
      <rect
        x="478"
        y="74"
        width="34"
        height="54"
        rx="4"
        fill="#4469f014"
        stroke="#b9c6f5"
        strokeWidth="1.2"
      />
      <rect x="618" y="148" width="18" height="10" rx="3" fill="#eecf7f" />
      <rect x="34" y="158" width="604" height="12" rx="3" fill="#5d5d5e" />
      <rect
        x="300"
        y="170"
        width="66"
        height="18"
        rx="5"
        fill="#fff"
        stroke="#c6c6c9"
        strokeWidth="1.2"
      />
      {fuelPercent != null ? (
        <rect
          x="300"
          y="170"
          width={(66 * Math.max(0, Math.min(100, fuelPercent))) / 100}
          height="18"
          rx="5"
          fill="#4469f0"
          fillOpacity=".22"
        />
      ) : null}
      {[...rear, 566].map((x, index) => (
        <g key={index}>
          <circle cx={x} cy="176" r={count > 6 ? 18 : 24} fill="#2e2e30" />
          <circle cx={x} cy="176" r="11" fill="#c6c6c9" />
          <circle cx={x} cy="176" r="3" fill="#5d5d5e" />
        </g>
      ))}
      <text
        x="250"
        y="108"
        textAnchor="middle"
        fontFamily="monospace"
        fontSize="15"
        letterSpacing="3"
        fill="#b9b9ba"
      >
        {reg}
      </text>
    </svg>
  );
}

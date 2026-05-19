interface Props {
  /** 0 → 1, how far along the path the robot is. */
  progress: number;
  height?: number;
}

/**
 * A horizontal "robot is on the way to your car" route.
 * Dotted grid background suggests a parking garage layout; the robot icon
 * smoothly slides along the path and the connection between bot and car
 * fills as it approaches.
 */
export default function RobotDispatch({ progress, height = 180 }: Props) {
  const width = 320;
  const p = Math.max(0, Math.min(1, progress));
  const padLeft = 36;
  const padRight = 36;
  const pathY = height * 0.6;
  const robotX = padLeft + (width - padLeft - padRight) * p;
  const carX = width - padRight;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" preserveAspectRatio="none">
      <defs>
        <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e5e7eb" strokeWidth="0.5" />
        </pattern>
        <linearGradient id="route-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.9} />
          <stop offset="100%" stopColor="#10b981" stopOpacity={0.9} />
        </linearGradient>
      </defs>

      {/* Garage-floor grid background */}
      <rect width={width} height={height} fill="url(#grid)" opacity={0.5} />

      {/* Route path */}
      <line
        x1={padLeft}
        x2={width - padRight}
        y1={pathY}
        y2={pathY}
        stroke="#e5e7eb"
        strokeWidth={3}
        strokeDasharray="5 6"
        strokeLinecap="round"
      />
      {/* Completed segment of the route */}
      <line
        x1={padLeft}
        x2={robotX}
        y1={pathY}
        y2={pathY}
        stroke="url(#route-grad)"
        strokeWidth={3}
        strokeLinecap="round"
      />

      {/* Origin pin (charging station) */}
      <g transform={`translate(${padLeft}, ${pathY})`}>
        <circle r={10} fill="white" stroke="#94a3b8" strokeWidth={1.5} />
        <text textAnchor="middle" dy="4" fontSize="11" fill="#475569">⚡</text>
      </g>

      {/* Destination (car) */}
      <g transform={`translate(${carX}, ${pathY})`}>
        <circle r={14} fill="#dbeafe" stroke="#3b82f6" strokeWidth={2} />
        <text textAnchor="middle" dy="5" fontSize="16">🚙</text>
      </g>

      {/* Robot — moves with progress */}
      <g
        transform={`translate(${robotX}, ${pathY})`}
        style={{ transition: "transform 1s cubic-bezier(0.4, 0, 0.2, 1)" }}
      >
        {/* shadow */}
        <ellipse cx={0} cy={14} rx={10} ry={2.5} fill="black" opacity={0.15} />
        {/* glow ring while moving */}
        <circle r={18} fill="none" stroke="#3b82f6" strokeOpacity={0.3} strokeWidth={1}>
          <animate attributeName="r" values="14;20;14" dur="2s" repeatCount="indefinite" />
          <animate attributeName="stroke-opacity" values="0.3;0;0.3" dur="2s" repeatCount="indefinite" />
        </circle>
        {/* body */}
        <circle r={12} fill="#2563eb" />
        <text textAnchor="middle" dy="5" fontSize="14">🤖</text>
      </g>

      {/* Caption */}
      <text
        x={width / 2}
        y={height - 14}
        textAnchor="middle"
        fontSize="10"
        fill="#64748b"
        fontFamily="ui-monospace, monospace"
      >
        {p < 1 ? `${Math.round(p * 100)}% en route` : "Connecting…"}
      </text>
    </svg>
  );
}

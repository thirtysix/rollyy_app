interface Props {
  /** Current power output in kW. */
  kw: number;
  /** Rated maximum power for the gauge scale. */
  maxKw: number;
  size?: number;
  color?: string;
}

/**
 * Half-circle speedometer-style gauge with a needle.
 * Shows current vs rated charging power at a glance.
 */
export default function PowerGauge({
  kw,
  maxKw,
  size = 120,
  color = "#10b981",
}: Props) {
  const width = size;
  const height = size * 0.65;
  const cx = width / 2;
  const cy = height * 0.95;
  const radius = width * 0.42;
  const start = Math.PI; // 180°
  const end = 2 * Math.PI; // 360°
  const fraction = Math.max(0, Math.min(1, kw / maxKw));
  const needleAngle = start + (end - start) * fraction;

  const arc = (from: number, to: number, r: number) => {
    const x1 = cx + r * Math.cos(from);
    const y1 = cy + r * Math.sin(from);
    const x2 = cx + r * Math.cos(to);
    const y2 = cy + r * Math.sin(to);
    const large = to - from > Math.PI ? 1 : 0;
    return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
  };

  const needleX = cx + (radius - 8) * Math.cos(needleAngle);
  const needleY = cy + (radius - 8) * Math.sin(needleAngle);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      {/* track */}
      <path d={arc(start, end, radius)} fill="none" stroke="#e5e7eb" strokeWidth={8} strokeLinecap="round" />
      {/* progress */}
      <path
        d={arc(start, needleAngle, radius)}
        fill="none"
        stroke={color}
        strokeWidth={8}
        strokeLinecap="round"
        style={{ transition: "all 600ms cubic-bezier(0.4,0,0.2,1)" }}
      />
      {/* needle */}
      <line
        x1={cx}
        y1={cy}
        x2={needleX}
        y2={needleY}
        stroke="#1f2937"
        strokeWidth={2.5}
        strokeLinecap="round"
        style={{ transition: "all 600ms cubic-bezier(0.4,0,0.2,1)" }}
      />
      <circle cx={cx} cy={cy} r={5} fill="#1f2937" />
    </svg>
  );
}

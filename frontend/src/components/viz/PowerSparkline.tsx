interface Props {
  /** Array of power-kW samples, ordered oldest → newest. */
  samples: number[];
  /** Peak kW for normalizing the y-axis (e.g., the charger rated power). */
  peakKw: number;
  /** Height in px. Width is responsive via viewBox. */
  height?: number;
  color?: string;
}

export default function PowerSparkline({
  samples,
  peakKw,
  height = 80,
  color = "#10b981",
}: Props) {
  const width = 320;
  const padding = 4;

  // Always show at least the rated capacity for context, even with no samples yet
  const yMax = Math.max(peakKw, 1) * 1.1;
  const n = Math.max(samples.length, 2);

  const xAt = (i: number) =>
    padding + ((width - 2 * padding) * i) / (n - 1);
  const yAt = (v: number) =>
    height - padding - ((height - 2 * padding) * v) / yMax;

  const points = samples.length === 0
    ? [{ x: xAt(0), y: yAt(0) }, { x: xAt(1), y: yAt(0) }]
    : samples.map((v, i) => ({ x: xAt(i), y: yAt(v) }));

  // Build a smooth-ish path with quadratic curves between consecutive samples
  let d = `M ${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = (prev.x + curr.x) / 2;
    d += ` Q ${prev.x},${prev.y} ${midX},${(prev.y + curr.y) / 2}`;
    if (i === points.length - 1) {
      d += ` T ${curr.x},${curr.y}`;
    }
  }

  // Area fill path (same as line but closed to the baseline)
  const areaD = `${d} L ${points[points.length - 1].x},${height - padding} L ${points[0].x},${height - padding} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" preserveAspectRatio="none">
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.35} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      {/* baseline grid: 25%, 50%, 75% */}
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1={padding}
          x2={width - padding}
          y1={height - padding - (height - 2 * padding) * f}
          y2={height - padding - (height - 2 * padding) * f}
          stroke="currentColor"
          strokeOpacity={0.08}
          strokeDasharray="2 3"
        />
      ))}
      <path d={areaD} fill="url(#spark-fill)" />
      <path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
      {samples.length > 0 && (
        <circle
          cx={points[points.length - 1].x}
          cy={points[points.length - 1].y}
          r={3.5}
          fill={color}
        >
          <animate attributeName="r" values="3.5;5;3.5" dur="1.5s" repeatCount="indefinite" />
        </circle>
      )}
    </svg>
  );
}

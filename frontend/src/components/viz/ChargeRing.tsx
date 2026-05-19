import { ReactNode } from "react";

interface Props {
  /** 0 → 1 progress fraction. Values >1 wrap continuously for "indeterminate" charging. */
  progress: number;
  /** Color of the active arc. */
  color?: string;
  /** Color of the inactive track. */
  trackColor?: string;
  /** Pixel size of the ring. */
  size?: number;
  /** Stroke width. */
  stroke?: number;
  /** Whether to animate a subtle pulsing rotation (good for "live" indicator). */
  pulse?: boolean;
  children?: ReactNode;
}

export default function ChargeRing({
  progress,
  color = "#10b981",
  trackColor = "#e5e7eb",
  size = 240,
  stroke = 14,
  pulse = false,
  children,
}: Props) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress % 1));
  const dashOffset = circumference * (1 - clamped);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        className={pulse ? "animate-[spin_8s_linear_infinite]" : ""}
        style={{ transform: "rotate(-90deg)" }}
      >
        <defs>
          <linearGradient id="charge-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color} stopOpacity={0.6} />
            <stop offset="100%" stopColor={color} stopOpacity={1} />
          </linearGradient>
          <filter id="charge-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#charge-grad)"
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          filter="url(#charge-glow)"
          style={{ transition: "stroke-dashoffset 800ms cubic-bezier(0.4, 0, 0.2, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

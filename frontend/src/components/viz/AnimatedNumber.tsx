import { useEffect, useRef, useState } from "react";

interface Props {
  value: number;
  /** How many digits after the decimal point to show. */
  decimals?: number;
  /** Animation duration in ms when value changes. */
  durationMs?: number;
  className?: string;
}

/**
 * Smoothly counts from the previous value to the new value.
 * Used for balance / kWh / range readouts so they animate in instead of jumping.
 */
export default function AnimatedNumber({
  value,
  decimals = 0,
  durationMs = 500,
  className,
}: Props) {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const startRef = useRef<number>(0);

  useEffect(() => {
    fromRef.current = display;
    startRef.current = performance.now();
    let raf = 0;

    const step = (t: number) => {
      const elapsed = t - startRef.current;
      const u = Math.min(1, elapsed / durationMs);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - u, 3);
      const v = fromRef.current + (value - fromRef.current) * eased;
      setDisplay(v);
      if (u < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, durationMs]);

  return (
    <span className={className}>
      {display.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
    </span>
  );
}

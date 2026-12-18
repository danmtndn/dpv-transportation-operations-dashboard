"use client";

import { useEffect, useState } from "react";
import { formatUsd } from "@/lib/format";
import { useReducedMotion } from "@/lib/use-reduced-motion";

const DURATION_MS = 750;

/**
 * Counts up to `value` on first render. The server renders the exact final
 * text, and the animation always ends on it (money is formatted from the
 * original string, never from the animated float).
 */
export function CountUp({ value, kind }: { value: string; kind: "count" | "usd" }) {
  const target = Number(value);
  const reduced = useReducedMotion();
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    if (reduced || target === 0) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS);
      setProgress(1 - (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduced, target]);

  if (progress >= 1) return <>{kind === "usd" ? formatUsd(value) : value}</>;
  const current = target * progress;
  return <>{kind === "usd" ? formatUsd(current) : Math.round(current)}</>;
}

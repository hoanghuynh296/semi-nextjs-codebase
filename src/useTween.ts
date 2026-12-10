"use client";

// Numbers that glide to their new values when data changes (charts). The first render and the server render are the
// values themselves; the first appearance is CSS (.semi-chart-* in base-global.css). Reduced motion: no tween.
import { useLayoutEffect, useRef, useState } from "react";

/** Same length and curve as motion-disclosure (300ms ease-out). */
const DURATION_MS = 300;

export function useTween(target: number[], animate: boolean): number[] {
  const key = target.join(",");
  const [frame, setFrame] = useState<{ key: string; values: number[] } | null>(null);
  const shown = useRef(target);
  useLayoutEffect(() => {
    const from = shown.current;
    if (!animate || from.join(",") === key || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      shown.current = target;
      setFrame(null);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / DURATION_MS));
      const eased = 1 - (1 - p) ** 3;
      // a point that did not exist before grows from 0
      const values = target.map((t, i) => (from[i] ?? 0) + (t - (from[i] ?? 0)) * eased);
      shown.current = p < 1 ? values : target;
      setFrame(p < 1 ? { key, values } : null);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    step(start);
    return () => cancelAnimationFrame(raf);
  }, [key, animate]); // eslint-disable-line react-hooks/exhaustive-deps -- `key` stands for `target`
  return frame?.key === key ? frame.values : target;
}

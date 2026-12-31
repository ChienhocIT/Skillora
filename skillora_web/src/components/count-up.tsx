"use client";

import { useEffect, useRef } from "react";

import { prefersReducedMotion } from "@/lib/motion";

/** Counts from zero once, on first show. The server and assistive tech always get the final value. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || shown.current || value < 2 || prefersReducedMotion()) return;
    shown.current = true;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min(1, (now - start) / 650);
      element.textContent = Math.round(value * (1 - (1 - progress) ** 3)).toLocaleString("en-US");
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
      element.textContent = value.toLocaleString("en-US");
    };
  }, [value]);

  return (
    <span ref={ref} suppressHydrationWarning>
      {value.toLocaleString("en-US")}
    </span>
  );
}

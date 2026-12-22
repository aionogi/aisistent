"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * The filled part of a progress bar. Its scale is set through the CSSOM after
 * rendering, because the Content-Security-Policy blocks inline style
 * attributes in server-rendered HTML. The bar's CSS gives it the full width,
 * `transform: scaleX(0)` and a left transform origin; scaling instead of
 * changing the width keeps each step off the layout.
 */
export default function ProgressFill({ fraction, className }: { fraction: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    ref.current?.style.setProperty("transform", `scaleX(${Math.min(Math.max(fraction, 0), 1)})`);
  }, [fraction]);
  return <span ref={ref} className={className} />;
}

"use client";

import { useEffect } from "react";

/**
 * Tracks cursor position relative to any `.liquid-btn` control so the specular
 * bevel rim and caustic highlight subtly follow the pointer across edges.
 */
export function LiquidGlassPointerTracker() {
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    const handleMove = (e: PointerEvent) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(".liquid-btn");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      target.style.setProperty("--lx", `${x.toFixed(1)}%`);
      target.style.setProperty("--ly", `${y.toFixed(1)}%`);
    };

    document.addEventListener("pointermove", handleMove, { passive: true });
    return () => document.removeEventListener("pointermove", handleMove);
  }, []);

  return null;
}

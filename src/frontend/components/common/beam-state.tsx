"use client";

import { useEffect, useState } from "react";
import { BorderBeam } from "border-beam";
import type { BorderBeamSize, BorderBeamColorVariant, BorderBeamTheme } from "border-beam";
import { cn } from "@/lib/utils";

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function BeamState({
  active,
  size = "pulse-inner",
  colorVariant = "ocean",
  theme = "light",
  strength = 0.62,
  duration = 2.6,
  borderRadius = 6,
  className,
  children,
}: {
  active: boolean;
  size?: BorderBeamSize;
  colorVariant?: BorderBeamColorVariant;
  theme?: BorderBeamTheme;
  strength?: number;
  duration?: number;
  borderRadius?: number;
  className?: string;
  children: React.ReactNode;
}) {
  const reduced = usePrefersReducedMotion();

  return (
    <BorderBeam
      size={size}
      colorVariant={colorVariant}
      theme={theme}
      strength={strength}
      duration={duration}
      borderRadius={borderRadius}
      active={active && !reduced}
      className={cn("block w-full", className)}
    >
      {children}
    </BorderBeam>
  );
}

export function BeamLoadingPanel({
  label = "Loading Nivarana Hospital…",
  sublabel = "Preparing clinical records and live schedules",
  dark = false,
}: {
  label?: string;
  sublabel?: string;
  dark?: boolean;
}) {
  return (
    <div className="min-h-[52vh] flex items-center justify-center px-6 py-20">
      <div className="w-full max-w-md">
        <BeamState
          active
          size="pulse-inner"
          colorVariant="ocean"
          theme={dark ? "dark" : "light"}
          strength={0.68}
          duration={2.4}
          borderRadius={8}
        >
          <div
            aria-busy="true"
            role="status"
            className={cn(
              "rounded-[8px] border px-7 py-8 space-y-3",
              dark
                ? "bg-navy text-white border-white/15"
                : "bg-white text-navy border-hairline"
            )}
          >
            <div className="flex items-center gap-3">
              <span
                className="w-2.5 h-2.5 rounded-full bg-teal animate-pulse shrink-0"
                aria-hidden="true"
              />
              <p className="font-display text-[17px] font-medium tracking-[-0.01em]">
                {label}
              </p>
            </div>
            <p className={cn("text-[13.5px]", dark ? "text-white/70" : "text-ink-muted")}>
              {sublabel}
            </p>
            <div className="pt-2 space-y-2" aria-hidden="true">
              <div className={cn("h-2.5 rounded-full w-4/5", dark ? "bg-white/12" : "bg-canvas")} />
              <div className={cn("h-2.5 rounded-full w-3/5", dark ? "bg-white/8" : "bg-canvas")} />
            </div>
          </div>
        </BeamState>
      </div>
    </div>
  );
}

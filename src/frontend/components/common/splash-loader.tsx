"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { BorderBeam } from "border-beam";
import { NivaraLogoMark } from "@/frontend/components/common/nivara-logo";

/**
 * Full-screen splash loader using BorderBeam (`beam-glow-states`) + GSAP:
 * 1. Reveals the exact folded N-cross SVG logo inside a glowing dark-glass frame
 *    alongside the Radiant RR Bold hospital name.
 * 2. Smoothly launches the SVG logo along a curved quadratic Bézier arc straight
 *    to the live navbar logo anchor while dissolving the splash backdrop.
 * 3. Fires `nivara:splash-done` so the hero headline unmask choreographs seamlessly.
 */
export function SplashLoader() {
  const [mounted, setMounted] = useState(true);
  const [beamActive, setBeamActive] = useState(false);

  const overlayRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const emblemSpacerRef = useRef<HTMLDivElement>(null);
  const flyingLogoRef = useRef<HTMLDivElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      window.dispatchEvent(new CustomEvent("nivara:splash-done"));
      setMounted(false);
      return;
    }

    // Lock body scrolling briefly during the intro splash
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Temporarily dim the docked navbar logo so the flying arc lands cleanly into it
    const navMark = document.querySelector<HTMLElement>("[data-navbar-logo-mark]");
    const navText = document.querySelector<HTMLElement>("[data-navbar-logo-text]");
    if (navMark) gsap.set(navMark, { opacity: 0 });
    if (navText) gsap.set(navText, { opacity: 0, x: -6 });

    setBeamActive(true);

    const flyingEl = flyingLogoRef.current;
    const emblemEl = emblemSpacerRef.current;
    const backdropEl = backdropRef.current;
    const cardEl = cardRef.current;
    const wordmarkEl = wordmarkRef.current;
    const progressEl = progressRef.current;
    const statusEl = statusRef.current;

    if (!flyingEl || !emblemEl || !backdropEl || !cardEl || !wordmarkEl) {
      document.body.style.overflow = prevOverflow;
      setMounted(false);
      return;
    }

    // Snap flying SVG precisely over the BorderBeam emblem center on any screen size
    const initialEmblemRect = emblemEl.getBoundingClientRect();
    gsap.set(flyingEl, {
      left: initialEmblemRect.left,
      top: initialEmblemRect.top,
      width: initialEmblemRect.width,
      height: initialEmblemRect.height,
      margin: 0,
      opacity: 1,
    });

    const logoTop = flyingEl.querySelector("[data-logo-top]");
    const logoBottom = flyingEl.querySelector("[data-logo-bottom]");
    const logoRibbon = flyingEl.querySelector("[data-logo-ribbon]");
    const logoFoldR = flyingEl.querySelector("[data-logo-fold-r]");
    const logoFoldL = flyingEl.querySelector("[data-logo-fold-l]");

    const tl = gsap.timeline({
      onComplete: () => {
        document.body.style.overflow = prevOverflow;
        if (navMark) gsap.set(navMark, { opacity: 1, clearProps: "opacity" });
        if (navText) gsap.to(navText, { opacity: 1, x: 0, duration: 0.45, ease: "power3.out" });
        window.dispatchEvent(new CustomEvent("nivara:splash-done"));
        setMounted(false);
      },
    });

    // Stage 1: Geometric SVG facet assembly inside BorderBeam dark glass emblem
    tl.fromTo(
      cardEl,
      { opacity: 0, scale: 0.94 },
      { opacity: 1, scale: 1, duration: 0.52, ease: "power4.out" }
    )
      .fromTo(
        logoRibbon,
        { scaleX: 0, opacity: 0, transformOrigin: "50% 50%" },
        { scaleX: 1, opacity: 1, duration: 0.52, ease: "power4.out" },
        0.12
      )
      .fromTo(
        [logoFoldL, logoFoldR],
        { opacity: 0, scale: 0.7, transformOrigin: "50% 50%" },
        { opacity: 1, scale: 1, duration: 0.36, ease: "power3.out", stagger: 0.06 },
        0.34
      )
      .fromTo(
        logoTop,
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.52, ease: "power4.out" },
        0.32
      )
      .fromTo(
        logoBottom,
        { y: -16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.52, ease: "power4.out" },
        0.36
      )
      .fromTo(
        wordmarkEl.children,
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.58, ease: "power4.out", stagger: 0.08 },
        0.44
      );

    if (progressEl) {
      tl.fromTo(
        progressEl,
        { scaleX: 0, transformOrigin: "left center" },
        { scaleX: 1, duration: 1.05, ease: "power2.inOut" },
        0.2
      );
    }

    // Hold briefly so the beam glow and wordmark register cleanly
    tl.to({}, { duration: 0.28 });

    // Fade out BorderBeam before arc flight begins so its 0.5s exit finishes gracefully
    tl.call(() => setBeamActive(false));

    // Stage 2: Compute live quadratic Bézier arc from splash center -> exact navbar logo anchor
    tl.call(() => {
      const targetRect = navMark?.getBoundingClientRect();
      const startRect = flyingEl.getBoundingClientRect();

      // Re-anchor flying SVG to fixed screen coords so it detaches freely from the fading card
      const startCX = startRect.left + startRect.width / 2;
      const startCY = startRect.top + startRect.height / 2;
      const targetCX = targetRect ? targetRect.left + targetRect.width / 2 : 64;
      const targetCY = targetRect ? targetRect.top + targetRect.height / 2 : 36;
      const endScale = targetRect ? targetRect.width / startRect.width : 0.36;

      // Quadratic Bézier control point creates an elegant sweeping upward-left arc
      const ctrlX = startCX * 0.72 + targetCX * 0.28;
      const ctrlY = Math.min(startCY, targetCY) - Math.min(110, window.innerHeight * 0.14);

      // Hide static text & glass card smoothly while logo takes flight
      gsap.to([wordmarkEl, statusEl, cardEl], {
        opacity: 0,
        y: -14,
        duration: 0.36,
        ease: "power3.in",
      });

      // Lift deep navy backdrop concurrently so the hero atrium emerges underneath
      gsap.to(backdropEl, {
        opacity: 0,
        duration: 0.68,
        delay: 0.14,
        ease: "power3.inOut",
      });

      // Arc flight animation driven smoothly by GSAP
      const proxy = { t: 0 };
      gsap.to(proxy, {
        t: 1,
        duration: 0.88,
        ease: "power4.inOut",
        onUpdate: () => {
          const t = proxy.t;
          const inv = 1 - t;
          const x = inv * inv * startCX + 2 * inv * t * ctrlX + t * t * targetCX;
          const y = inv * inv * startCY + 2 * inv * t * ctrlY + t * t * targetCY;
          const dx = x - startCX;
          const dy = y - startCY;
          const scale = 1 + (endScale - 1) * t;
          // Gentle aerodynamic bank along the arc crest, settling cleanly at 0°
          const rotate = Math.sin(t * Math.PI) * -9;

          gsap.set(flyingEl, {
            x: dx,
            y: dy,
            scale,
            rotation: rotate,
            transformOrigin: "50% 50%",
          });
        },
        onComplete: () => {
          // Crossfade cleanly onto the real docked navbar logo
          if (navMark) gsap.set(navMark, { opacity: 1 });
          if (navText) {
            gsap.to(navText, {
              opacity: 1,
              x: 0,
              duration: 0.45,
              ease: "power3.out",
            });
          }
          gsap.to(flyingEl, {
            opacity: 0,
            duration: 0.14,
            ease: "power2.out",
          });
        },
      });
    });

    // Give the arc flight + crossfade time to finish cleanly
    tl.to({}, { duration: 1.02 });

    // Safety fallback timer ensures splash never blocks interaction
    const safety = window.setTimeout(() => {
      document.body.style.overflow = prevOverflow;
      if (navMark) gsap.set(navMark, { opacity: 1, clearProps: "opacity" });
      if (navText) gsap.set(navText, { opacity: 1, x: 0, clearProps: "opacity,transform" });
      window.dispatchEvent(new CustomEvent("nivara:splash-done"));
      setMounted(false);
    }, 3400);

    return () => {
      window.clearTimeout(safety);
      tl.kill();
      document.body.style.overflow = prevOverflow;
      if (navMark) gsap.set(navMark, { opacity: 1, clearProps: "opacity" });
      if (navText) gsap.set(navText, { opacity: 1, x: 0, clearProps: "opacity,transform" });
    };
  }, []);

  if (!mounted) return null;

  return (
    <div
      ref={overlayRef}
      role="status"
      aria-live="polite"
      aria-label="Loading Nivara Hospital"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center pointer-events-auto"
    >
      {/* Deep Navy architectural backdrop */}
      <div
        ref={backdropRef}
        className="absolute inset-0 bg-[#0B192C]"
        aria-hidden="true"
      />

      {/* Centered content wrapper */}
      <div className="relative z-10 flex flex-col items-center">
        {/* Glass emblem frame powered by BorderBeam (`beam-glow-states`) */}
        <div ref={cardRef} className="opacity-0 mb-7">
          <BorderBeam
            size="pulse-inner"
            colorVariant="ocean"
            theme="dark"
            strength={0.78}
            duration={2.0}
            borderRadius={24}
            active={beamActive}
          >
            <div className="w-[144px] h-[144px] rounded-[24px] bg-[#0F223A]/85 border border-white/12 flex items-center justify-center shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)]">
              {/* Spacer measured dynamically so the flying SVG docks at its exact center */}
              <div ref={emblemSpacerRef} className="w-[88px] h-[88px]" aria-hidden="true" />
            </div>
          </BorderBeam>
        </div>

        {/* Hospital Name */}
        <div ref={wordmarkRef} className="text-center space-y-1.5">
          <p className="font-radiant text-[clamp(2rem,4vw,2.75rem)] font-bold tracking-[-0.015em] text-[#FAF9F5] opacity-0 leading-none">
            Nivara Hospital
          </p>
          <p className="text-[13.5px] tracking-[0.04em] text-white/65 opacity-0">
            Healthcare with Compassion. Excellence in Every Step.
          </p>
        </div>

        {/* Restrained progress indicator */}
        <div
          ref={statusRef}
          className="mt-8 w-44 h-[2px] bg-white/12 rounded-full overflow-hidden"
          aria-hidden="true"
        >
          <div
            ref={progressRef}
            className="h-full w-full bg-gradient-to-r from-[#007ECD] via-[#16BEFD] to-[#2AEEEC] origin-left scale-x-0"
          />
        </div>
      </div>

      {/* Detached Flying SVG Logo Mark — dynamically aligned inside the BorderBeam emblem, then arcs to Navbar */}
      <div
        ref={flyingLogoRef}
        className="fixed left-0 top-0 w-[88px] h-[88px] z-[130] pointer-events-none flex items-center justify-center opacity-0"
        style={{ willChange: "transform, opacity" }}
      >
        <NivaraLogoMark size={88} />
      </div>
    </div>
  );
}

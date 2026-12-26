"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { NivaraLogoMark } from "@/frontend/components/common/nivara-logo";

/**
 * Full-screen white loading splash screen:
 * 1. Crisp white (#FFFFFF) canvas with the Nivarana Hospital SVG logo mark
 *    assembling at center.
 * 2. Reveals "Nivarana Hospital" with a masked wipe + upward settle effect.
 * 3. Smoothly arcs the SVG logo mark to the live navbar anchor while fading
 *    the white canvas to reveal the page, firing `nivara:splash-done`.
 */
export function SplashLoader() {
  const [mounted, setMounted] = useState(true);

  const overlayRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const emblemSpacerRef = useRef<HTMLDivElement>(null);
  const flyingLogoRef = useRef<HTMLDivElement>(null);
  const nameMaskRef = useRef<HTMLSpanElement>(null);
  const hospitalMaskRef = useRef<HTMLSpanElement>(null);
  const taglineRef = useRef<HTMLParagraphElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      window.dispatchEvent(new CustomEvent("nivara:splash-done"));
      setMounted(false);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const navMark = document.querySelector<HTMLElement>("[data-navbar-logo-mark]");
    const navText = document.querySelector<HTMLElement>("[data-navbar-logo-text]");
    if (navMark) gsap.set(navMark, { opacity: 0 });
    if (navText) gsap.set(navText, { opacity: 0, x: -6 });

    const flyingEl = flyingLogoRef.current;
    const emblemEl = emblemSpacerRef.current;
    const backdropEl = backdropRef.current;
    const nameEl = nameMaskRef.current;
    const hospitalEl = hospitalMaskRef.current;
    const taglineEl = taglineRef.current;
    const progressEl = progressRef.current;
    const statusEl = statusRef.current;

    if (!flyingEl || !emblemEl || !backdropEl || !nameEl || !hospitalEl) {
      document.body.style.overflow = prevOverflow;
      setMounted(false);
      return;
    }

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
        if (navText) gsap.to(navText, { opacity: 1, x: 0, duration: 0.4, ease: "power3.out" });
        window.dispatchEvent(new CustomEvent("nivara:splash-done"));
        setMounted(false);
      },
    });

    // Stage 1: Geometric SVG logo facet assembly on crisp white
    tl.fromTo(
      logoRibbon,
      { scaleX: 0, opacity: 0, transformOrigin: "50% 50%" },
      { scaleX: 1, opacity: 1, duration: 0.48, ease: "power4.out" },
      0.08
    )
      .fromTo(
        [logoFoldL, logoFoldR],
        { opacity: 0, scale: 0.72, transformOrigin: "50% 50%" },
        { opacity: 1, scale: 1, duration: 0.34, ease: "power3.out", stagger: 0.06 },
        0.26
      )
      .fromTo(
        logoTop,
        { y: 14, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.46, ease: "power4.out" },
        0.24
      )
      .fromTo(
        logoBottom,
        { y: -14, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.46, ease: "power4.out" },
        0.28
      );

    // Stage 2: Masked reveal effect for "Nivarana Hospital"
    tl.fromTo(
      nameEl,
      { yPercent: 105, clipPath: "inset(0 100% 0 0)", opacity: 0 },
      {
        yPercent: 0,
        clipPath: "inset(0 0% 0 0)",
        opacity: 1,
        duration: 0.65,
        ease: "power4.out",
      },
      0.38
    )
      .fromTo(
        hospitalEl,
        { yPercent: 105, clipPath: "inset(0 100% 0 0)", opacity: 0 },
        {
          yPercent: 0,
          clipPath: "inset(0 0% 0 0)",
          opacity: 1,
          duration: 0.58,
          ease: "power4.out",
        },
        0.52
      );

    if (taglineEl) {
      tl.fromTo(
        taglineEl,
        { y: 10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, ease: "power3.out" },
        0.68
      );
    }

    if (progressEl) {
      tl.fromTo(
        progressEl,
        { scaleX: 0, transformOrigin: "left center" },
        { scaleX: 1, duration: 0.9, ease: "power2.inOut" },
        0.2
      );
    }

    // Hold briefly so the revealed logo and name register cleanly
    tl.to({}, { duration: 0.25 });

    // Stage 3: Arc logo to navbar anchor & dissolve white splash backdrop
    tl.call(() => {
      const targetRect = navMark?.getBoundingClientRect();
      const startRect = flyingEl.getBoundingClientRect();

      const startCX = startRect.left + startRect.width / 2;
      const startCY = startRect.top + startRect.height / 2;
      const targetCX = targetRect ? targetRect.left + targetRect.width / 2 : 64;
      const targetCY = targetRect ? targetRect.top + targetRect.height / 2 : 36;
      const endScale = targetRect ? targetRect.width / startRect.width : 0.36;

      const ctrlX = startCX * 0.72 + targetCX * 0.28;
      const ctrlY = Math.min(startCY, targetCY) - Math.min(100, window.innerHeight * 0.12);

      gsap.to([nameEl, hospitalEl, taglineEl, statusEl].filter(Boolean), {
        opacity: 0,
        y: -12,
        duration: 0.32,
        ease: "power3.in",
      });

      gsap.to(backdropEl, {
        opacity: 0,
        duration: 0.62,
        delay: 0.12,
        ease: "power3.inOut",
      });

      const proxy = { t: 0 };
      gsap.to(proxy, {
        t: 1,
        duration: 0.8,
        ease: "power4.inOut",
        onUpdate: () => {
          const t = proxy.t;
          const inv = 1 - t;
          const x = inv * inv * startCX + 2 * inv * t * ctrlX + t * t * targetCX;
          const y = inv * inv * startCY + 2 * inv * t * ctrlY + t * t * targetCY;
          const dx = x - startCX;
          const dy = y - startCY;
          const scale = 1 + (endScale - 1) * t;
          const rotate = Math.sin(t * Math.PI) * -8;

          gsap.set(flyingEl, {
            x: dx,
            y: dy,
            scale,
            rotation: rotate,
            transformOrigin: "50% 50%",
          });
        },
        onComplete: () => {
          if (navMark) gsap.set(navMark, { opacity: 1 });
          if (navText) {
            gsap.to(navText, {
              opacity: 1,
              x: 0,
              duration: 0.4,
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

    tl.to({}, { duration: 0.92 });

    const safety = window.setTimeout(() => {
      document.body.style.overflow = prevOverflow;
      if (navMark) gsap.set(navMark, { opacity: 1, clearProps: "opacity" });
      if (navText) gsap.set(navText, { opacity: 1, x: 0, clearProps: "opacity,transform" });
      window.dispatchEvent(new CustomEvent("nivara:splash-done"));
      setMounted(false);
    }, 3200);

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
      aria-label="Loading Nivarana Hospital"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center pointer-events-auto"
    >
      {/* Pure white background screen */}
      <div
        ref={backdropRef}
        className="absolute inset-0 bg-[#FFFFFF]"
        aria-hidden="true"
      />

      {/* Centered Logo + Revealed Name */}
      <div className="relative z-10 flex flex-col items-center px-6">
        <div className="mb-6 flex items-center justify-center">
          <div ref={emblemSpacerRef} className="w-[88px] h-[88px]" aria-hidden="true" />
        </div>

        {/* Reveal mask container for Nivarana Hospital */}
        <div className="text-center space-y-2">
          <div className="overflow-hidden py-1">
            <p className="font-display text-[clamp(2rem,4.5vw,3rem)] font-bold tracking-[-0.03em] text-[#142B4A] leading-[1.05] flex items-baseline justify-center gap-2.5 flex-wrap">
              <span ref={nameMaskRef} className="inline-block opacity-0">
                Nivarana
              </span>
              <span ref={hospitalMaskRef} className="inline-block font-medium text-[#2F6F82] opacity-0">
                Hospital
              </span>
            </p>
          </div>
          <p
            ref={taglineRef}
            className="text-[14px] text-[#52606C] opacity-0"
          >
            Healthcare with Compassion. Excellence in Every Step.
          </p>
        </div>

        {/* Clean hairline progress bar */}
        <div
          ref={statusRef}
          className="mt-8 w-44 h-[2px] bg-[#E5EBF0] rounded-full overflow-hidden"
          aria-hidden="true"
        >
          <div
            ref={progressRef}
            className="h-full w-full bg-gradient-to-r from-[#007ECD] via-[#16BEFD] to-[#2AEEEC] origin-left scale-x-0"
          />
        </div>
      </div>

      {/* Flying SVG Logo Mark */}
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

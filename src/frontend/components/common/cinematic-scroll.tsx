"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Splits a heading into inline-block word spans WITHOUT any `overflow: hidden`
 * wrapper that could clip tall/wide serifs or final characters. Uses GPU clip-path
 * reveal + subtle upward settle instead.
 */
function splitWordsClip(element: HTMLElement) {
  if (element.dataset.splitReady === "true") return;
  const text = element.textContent || "";
  if (!text.trim()) return;
  const parts = text.split(/(\s+)/);
  element.textContent = "";
  element.setAttribute("aria-label", text.trim());

  parts.forEach((part) => {
    if (!part.trim()) {
      element.appendChild(document.createTextNode(part));
      return;
    }
    const word = document.createElement("span");
    word.className = "hero-word-clip";
    word.textContent = part;
    word.setAttribute("aria-hidden", "true");
    element.appendChild(word);
  });

  element.dataset.splitReady = "true";
}

export function CinematicScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      gsap.set("[data-radiant-animate]", { autoAlpha: 1, clearProps: "all" });
      return;
    }

    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.92,
    });

    lenis.on("scroll", ScrollTrigger.update);

    const raf = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    let heroPlayed = false;

    const runHeroTextReveal = () => {
      if (heroPlayed) return;
      heroPlayed = true;

      gsap.utils.toArray<HTMLElement>("[data-radiant-animate]").forEach((el) => {
        splitWordsClip(el);
        const words = el.querySelectorAll(".hero-word-clip");
        const isHero = el.dataset.radiantAnimate === "hero";

        gsap.fromTo(
          words,
          {
            y: isHero ? 30 : 20,
            opacity: 0,
            clipPath: "inset(0% 0% 100% 0%)",
            letterSpacing: "0.025em",
          },
          {
            y: 0,
            opacity: 1,
            clipPath: "inset(-15% -15% -20% -15%)",
            letterSpacing: "-0.02em",
            duration: isHero ? 0.92 : 0.72,
            ease: "power4.out",
            stagger: isHero ? 0.055 : 0.035,
            clearProps: "clipPath,letterSpacing",
          }
        );
      });
    };

    // Wait gracefully for SplashLoader arc reveal handoff, with fallback timer
    const onSplashDone = () => runHeroTextReveal();
    window.addEventListener("nivara:splash-done", onSplashDone, { once: true });
    const fallbackTimer = window.setTimeout(runHeroTextReveal, 2500);

    const ctx = gsap.context(() => {
      // Subtle parallax layers (hero image)
      gsap.utils.toArray<HTMLElement>("[data-parallax-layer]").forEach((layer) => {
        const speed = Number(layer.dataset.speed || "-0.1");
        const section = layer.closest("[data-parallax-section]") || layer;
        gsap.to(layer, {
          y: () => window.innerHeight * speed,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.9,
            invalidateOnRefresh: true,
          },
        });
      });

      // Sticky architectural facility stack depth progression (desktop only)
      if (window.innerWidth >= 1024) {
        gsap.utils.toArray<HTMLElement>("[data-sticky-stack]").forEach((stack) => {
          const cards = gsap.utils.toArray<HTMLElement>(
            stack.querySelectorAll("[data-stack-card]")
          );
          cards.forEach((card, index) => {
            const nextCard = cards[index + 1];
            if (!nextCard) return;
            gsap.to(card, {
              scale: 0.955 + index * 0.008,
              opacity: 0.88,
              ease: "none",
              scrollTrigger: {
                trigger: nextCard,
                start: "top 82%",
                end: "top 24%",
                scrub: true,
                invalidateOnRefresh: true,
              },
            });
          });
        });
      }
    });

    const handleRefresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", handleRefresh);
    const t = window.setTimeout(handleRefresh, 350);

    return () => {
      window.clearTimeout(t);
      window.clearTimeout(fallbackTimer);
      window.removeEventListener("nivara:splash-done", onSplashDone);
      window.removeEventListener("load", handleRefresh);
      ctx.revert();
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}

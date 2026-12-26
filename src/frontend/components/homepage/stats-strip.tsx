"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

interface StatItem {
  value: number;
  suffix?: string;
  label: string;
}

export function StatsStrip({ stats }: { stats: StatItem[] }) {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const counters = el.querySelectorAll<HTMLElement>("[data-stat-value]");

    if (reduceMotion) {
      counters.forEach((node) => {
        const target = Number(node.dataset.target || "0");
        const suffix = node.dataset.suffix || "";
        node.textContent = `${target.toLocaleString("en-IN")}${suffix}`;
      });
      return;
    }

    const ctx = gsap.context(() => {
      counters.forEach((node, idx) => {
        const target = Number(node.dataset.target || "0");
        const suffix = node.dataset.suffix || "";
        const obj = { val: 0 };

        gsap.to(obj, {
          val: target,
          duration: target > 1000 ? 1.8 : 1.25,
          delay: idx * 0.08,
          ease: "power3.out",
          snap: { val: 1 },
          scrollTrigger: {
            trigger: el,
            start: "top 88%",
            once: true,
          },
          onUpdate: () => {
            node.textContent = `${Math.round(obj.val).toLocaleString("en-IN")}${suffix}`;
          },
        });
      });
    }, el);

    return () => ctx.revert();
  }, [stats]);

  return (
    <section ref={sectionRef} className="bg-white border-b border-hairline">
      <div className="nivara-container">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-hairline">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="py-9 md:py-11 lg:px-8 first:lg:pl-0 last:lg:pr-0"
            >
              <p
                data-stat-value
                data-target={stat.value}
                data-suffix={stat.suffix || ""}
                className="font-display text-[36px] md:text-[44px] font-light tracking-[-0.03em] text-navy tabular-nums leading-none mb-2"
              >
                {stat.value.toLocaleString("en-IN")}
                {stat.suffix || ""}
              </p>
              <p className="text-[13.5px] text-ink-muted">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

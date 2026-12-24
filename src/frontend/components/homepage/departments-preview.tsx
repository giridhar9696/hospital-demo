"use client";

import Link from "next/link";
import { useState } from "react";
import type { Department } from "@/types";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/frontend/components/common/button";

const CATEGORIES = ["All", "Cardiac & Neuro", "Surgical", "Family & Care", "Diagnostics & Acute"] as const;

export function DepartmentsPreview({ departments }: { departments: Department[] }) {
  const [activeCat, setActiveCat] = useState<string>("All");

  const filtered =
    activeCat === "All"
      ? departments
      : departments.filter((d) => d.category === activeCat);

  return (
    <div>
      {/* Clean hairline filter tabs */}
      <div
        className="flex flex-wrap items-center gap-x-7 gap-y-2 border-b border-hairline pb-4 mb-2"
        role="tablist"
        aria-label="Filter departments by category"
      >
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={activeCat === cat}
            onClick={() => setActiveCat(cat)}
            className={cn(
              "text-[14px] font-medium pb-2 -mb-[17px] transition-colors cursor-pointer whitespace-nowrap",
              activeCat === cat
                ? "text-navy border-b-2 border-navy"
                : "text-ink-muted hover:text-navy"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Open horizontal editorial ledger — zero SaaS grid-box monotony */}
      <div className="divide-y divide-hairline border-b border-hairline">
        {filtered.map((dept) => (
          <div
            key={dept.id}
            className="py-7 md:py-8 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-center hover:bg-canvas/50 transition-colors -mx-3 px-3 rounded-[4px]"
          >
            <div className="md:col-span-3">
              <h3 className="font-display text-[21px] font-medium text-navy tracking-[-0.015em]">
                {dept.name}
              </h3>
              <p className="text-[13px] text-ink-muted mt-0.5">{dept.floor_wing}</p>
            </div>
            <p className="md:col-span-6 text-[15px] text-ink leading-relaxed max-w-xl">
              {dept.short_description}
            </p>
            <div className="md:col-span-3 flex md:justify-end">
              <Link
                href={`/departments/${dept.slug}`}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                Explore department
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

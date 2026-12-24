"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Department, Doctor } from "@/types";
import { formatINR } from "@/lib/utils";
import { buttonVariants } from "@/frontend/components/common/button";

export function DoctorDirectory({
  doctors,
  departments,
}: {
  doctors: Doctor[];
  departments: Department[];
}) {
  const [query, setQuery] = useState("");
  const [departmentId, setDepartmentId] = useState("all");
  const [minExp, setMinExp] = useState(0);
  const [sortBy, setSortBy] = useState<"name" | "experience">("experience");

  const filtered = useMemo(() => {
    return doctors
      .filter((doc) => {
        if (departmentId !== "all" && doc.department_id !== departmentId) return false;
        if (doc.experience_years < minExp) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          return (
            doc.full_name.toLowerCase().includes(q) ||
            doc.specialization.toLowerCase().includes(q) ||
            (doc.department_name || "").toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) =>
        sortBy === "experience"
          ? b.experience_years - a.experience_years
          : a.full_name.localeCompare(b.full_name)
      );
  }, [doctors, departmentId, minExp, query, sortBy]);

  return (
    <div>
      {/* Controls */}
      <div className="bg-white border border-hairline rounded-[4px] p-5 mb-10 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-5 relative">
          <label className="block text-[12.5px] font-medium text-ink-muted mb-1.5" htmlFor="doc-search">
            Search doctor or specialty
          </label>
          <Search className="w-4 h-4 text-ink-muted absolute left-3.5 bottom-3.5 pointer-events-none" />
          <input
            id="doc-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Cardiology, Dr. Sharma"
            className="w-full h-11 pl-10 pr-3.5 bg-canvas border border-hairline-strong rounded-[4px] text-[14.5px] focus:border-teal focus:outline-none"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-[12.5px] font-medium text-ink-muted mb-1.5" htmlFor="doc-dept">
            Department
          </label>
          <select
            id="doc-dept"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="w-full h-11 px-3 bg-canvas border border-hairline-strong rounded-[4px] text-[14.5px] focus:border-teal focus:outline-none"
          >
            <option value="all">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-[12.5px] font-medium text-ink-muted mb-1.5" htmlFor="doc-exp">
            Experience
          </label>
          <select
            id="doc-exp"
            value={minExp}
            onChange={(e) => setMinExp(Number(e.target.value))}
            className="w-full h-11 px-3 bg-canvas border border-hairline-strong rounded-[4px] text-[14.5px] focus:border-teal focus:outline-none"
          >
            <option value={0}>Any</option>
            <option value={10}>10+ years</option>
            <option value={15}>15+ years</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-[12.5px] font-medium text-ink-muted mb-1.5" htmlFor="doc-sort">
            Sort by
          </label>
          <select
            id="doc-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "name" | "experience")}
            className="w-full h-11 px-3 bg-canvas border border-hairline-strong rounded-[4px] text-[14.5px] focus:border-teal focus:outline-none"
          >
            <option value="experience">Most experienced</option>
            <option value="name">Name (A – Z)</option>
          </select>
        </div>
      </div>

      <p className="text-[13.5px] text-ink-muted mb-6">
        Showing <strong className="text-navy font-medium">{filtered.length}</strong> specialist{filtered.length === 1 ? "" : "s"}
      </p>

      {filtered.length === 0 ? (
        <div className="bg-white border border-hairline rounded-[4px] p-12 text-center">
          <p className="font-display text-[20px] text-navy mb-2">No doctors match your filters</p>
          <p className="text-[14.5px] text-ink-muted mb-5">Try clearing your search or selecting another department.</p>
          <button
            type="button"
            onClick={() => { setQuery(""); setDepartmentId("all"); setMinExp(0); }}
            className="text-[14px] font-medium text-teal underline underline-offset-4 cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filtered.map((doc) => (
            <article key={doc.id} className="group bg-white border border-hairline rounded-[4px] overflow-hidden flex flex-col hover:border-navy/40 transition-colors">
              <Link href={`/doctors/${doc.slug}`} className="photo-frame relative aspect-[3/4] bg-[#EDF1F3] block">
                <Image
                  src={doc.image_url}
                  alt={doc.full_name}
                  fill
                  sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
                  className="object-cover object-top"
                />
              </Link>
              <div className="p-5 flex-1 flex flex-col">
                <p className="text-[12px] font-medium text-teal mb-1">
                  {doc.department_name} · {doc.experience_years} yrs
                </p>
                <h2 className="font-display text-[18px] font-medium text-navy mb-1">
                  <Link href={`/doctors/${doc.slug}`} className="hover:text-teal transition-colors">
                    {doc.full_name}
                  </Link>
                </h2>
                <p className="text-[13px] text-ink-muted line-clamp-1 mb-2">{doc.qualification}</p>
                <p className="text-[13px] text-ink mb-4">{doc.availability_label}</p>
                <div className="mt-auto pt-4 border-t border-hairline space-y-2.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="text-ink-muted">Fee</span>
                    <span className="font-medium text-navy tabular-nums">{formatINR(doc.consultation_fee)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={`/doctors/${doc.slug}`}
                      className={buttonVariants({ variant: "secondary", size: "sm", className: "w-full" })}
                    >
                      Profile
                    </Link>
                    <Link
                      href={`/book-appointment?department=${doc.department_id}&doctor=${doc.id}`}
                      className={buttonVariants({ variant: "primary", size: "sm", className: "w-full" })}
                    >
                      Book
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

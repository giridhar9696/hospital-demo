"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Menu, X, ChevronDown, ArrowRight, LogOut } from "lucide-react";
import { NivaraLogo } from "@/frontend/components/common/nivara-logo";
import { buttonVariants } from "@/frontend/components/common/button";
import { cn } from "@/lib/utils";
import type { Department, HospitalSettings, SessionUser } from "@/types";

export function PublicNavbar({
  settings,
  departments,
  user,
}: {
  settings: HospitalSettings;
  departments: Department[];
  user: SessionUser | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [deptMenuOpen, setDeptMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const navLinks = [
    { href: "/about", label: "About" },
    { href: "/departments", label: "Departments", hasDropdown: true },
    { href: "/doctors", label: "Doctors" },
    { href: "/services", label: "Services" },
    { href: "/health-packages", label: "Packages" },
    { href: "/contact", label: "Contact" },
  ];

  const isActive = (href: string) => pathname.startsWith(href);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-hairline">
      <div className="nivara-container h-[72px] flex items-center justify-between gap-4 relative">
        <Link href="/" className="shrink-0" onClick={() => setMobileOpen(false)}>
          <NivaraLogo tone="dark" isNavbarAnchor />
        </Link>

        {/* Desktop single-row navigation */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
          {navLinks.map((item) => {
            if (item.hasDropdown) {
              return (
                <div
                  key={item.href}
                  className="relative"
                  onMouseEnter={() => setDeptMenuOpen(true)}
                  onMouseLeave={() => setDeptMenuOpen(false)}
                >
                  <Link
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1 px-3.5 py-2 text-[14.5px] font-medium transition-colors whitespace-nowrap",
                      isActive(item.href)
                        ? "text-navy border-b-2 border-navy"
                        : "text-ink hover:text-navy"
                    )}
                  >
                    {item.label}
                    <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                  </Link>

                  {deptMenuOpen && (
                    <div className="fixed left-0 right-0 top-[72px] bg-white border-b border-hairline z-50">
                      <div className="nivara-container py-9">
                        <div className="grid grid-cols-12 gap-10">
                          <div className="col-span-9 grid grid-cols-3 gap-x-8 gap-y-2">
                            {departments.slice(0, 12).map((dept) => (
                              <Link
                                key={dept.id}
                                href={`/departments/${dept.slug}`}
                                onClick={() => setDeptMenuOpen(false)}
                                className="py-2.5 border-b border-hairline/70 hover:border-navy transition-colors flex items-center justify-between text-[14.5px] font-medium text-ink-strong hover:text-navy"
                              >
                                <span>{dept.name}</span>
                                <span className="text-[12px] font-normal text-ink-muted">{dept.floor_wing}</span>
                              </Link>
                            ))}
                          </div>
                          <div className="col-span-3 border-l border-hairline pl-8 flex flex-col justify-between">
                            <div>
                              <p className="font-display text-[15px] font-medium text-navy mb-2">
                                24/7 Emergency
                              </p>
                              <p className="text-[14px] text-ink leading-relaxed mb-3">
                                Direct triage and trauma bay access off {settings.address}.
                              </p>
                              <p className="text-[15px] font-semibold text-navy tabular-nums">
                                {settings.phone_emergency}
                              </p>
                            </div>
                            <Link
                              href="/emergency"
                              onClick={() => setDeptMenuOpen(false)}
                              className={buttonVariants({ variant: "secondary", size: "sm", className: "w-fit mt-4" })}
                            >
                              Emergency information
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-3.5 py-2 text-[14.5px] font-medium transition-colors whitespace-nowrap",
                  isActive(item.href)
                    ? "text-navy border-b-2 border-navy"
                    : "text-ink hover:text-navy"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <Link
            href="/emergency"
            className="hidden xl:inline-flex text-[13.5px] font-medium text-[#8E2A2A] hover:underline underline-offset-4 px-2 whitespace-nowrap"
          >
            Emergency
          </Link>
          <Link
            href={
              user
                ? user.role === "patient"
                  ? "/patient/dashboard"
                  : "/admin/dashboard"
                : "/login"
            }
            className="px-3 py-2 text-[14px] font-medium text-ink hover:text-navy transition-colors whitespace-nowrap"
          >
            {user
              ? user.role === "patient"
                ? "Patient portal"
                : "Admin console"
              : "Sign in"}
          </Link>
          {user ? (
            <button
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <LogOut className="w-4 h-4" />
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          ) : (
            <Link
              href="/book-appointment"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              Book appointment
            </Link>
          )}
        </div>

        {/* Mobile menu trigger */}
        <div className="flex lg:hidden items-center gap-2">
          {user ? (
            <button
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Sign out
            </button>
          ) : (
            <Link
              href="/book-appointment"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Book
            </Link>
          )}
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((v) => !v)}
            className="w-10 h-10 inline-flex items-center justify-center border border-hairline rounded-[4px] text-navy"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile full-screen sheet */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[72px] bottom-0 bg-white z-40 overflow-y-auto border-t border-hairline">
          <div className="nivara-container py-6 flex flex-col">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="py-4 border-b border-hairline text-[18px] font-display font-medium text-navy flex items-center justify-between"
              >
                {item.label}
                <ArrowRight className="w-4 h-4 text-ink-muted" />
              </Link>
            ))}
            <div className="mt-6 flex flex-col gap-3">
              <Link
                href={user ? (user.role === "patient" ? "/patient/dashboard" : "/admin/dashboard") : "/login"}
                onClick={() => setMobileOpen(false)}
                className={buttonVariants({ variant: "secondary", size: "lg" })}
              >
                {user ? "Open dashboard" : "Sign in"}
              </Link>
              <Link
                href="/book-appointment"
                onClick={() => setMobileOpen(false)}
                className={buttonVariants({ variant: "primary", size: "lg" })}
              >
                Book appointment
              </Link>
            </div>
            <div className="mt-8 pt-6 border-t border-hairline text-[13.5px] text-ink-muted space-y-2">
              <p className="font-medium text-[#8E2A2A]">24/7 Emergency: {settings.phone_emergency}</p>
              <p>{settings.address}, {settings.city_state}</p>
              <p>OPD: {settings.opd_hours}</p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

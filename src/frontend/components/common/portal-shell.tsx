"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Calendar,
  FileText,
  CreditCard,
  Package,
  MessageSquare,
  User,
  Settings,
  LogOut,
  Menu,
  X,
  Stethoscope,
  Building2,
  Users,
  Globe,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";
import { NivaraLogo } from "@/frontend/components/common/nivara-logo";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types";
import '@/frontend/styles/management.css';

const ICON_MAP = {
  dashboard: LayoutDashboard,
  appointments: Calendar,
  reports: FileText,
  payments: CreditCard,
  packages: Package,
  feedback: MessageSquare,
  profile: User,
  settings: Settings,
  doctors: Stethoscope,
  departments: Building2,
  patients: Users,
  content: Globe,
  shield: ShieldCheck,
};

export interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof ICON_MAP;
}

export function PortalShell({
  title,
  user,
  navItems,
  children,
}: {
  title: string;
  user: SessionUser;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="management-theme min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Desktop sidebar */}
      <aside className="management-sidebar hidden lg:flex lg:w-64 lg:flex-col bg-navy text-white border-r border-white/10 lg:fixed lg:inset-y-0 no-print">
        <div className="h-[72px] px-6 flex items-center justify-between border-b border-white/12">
          <Link href="/">
            <NivaraLogo tone="light" compact />
          </Link>
          <span className="text-[11px] uppercase tracking-[0.12em] text-gold font-medium">
            {title}
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-[4px] text-[14px] font-medium transition-colors",
                  active
                    ? "bg-white/12 text-white"
                    : "text-white/70 hover:text-white hover:bg-white/[0.06]"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/12 space-y-3">
          <div className="px-2">
            <p className="text-[13.5px] font-medium text-white truncate">{user.full_name}</p>
            <p className="text-[12px] text-white/55 capitalize truncate">
              {user.role.replace(/_/g, " ")}
            </p>
          </div>
          <div className="flex items-center gap-2 px-1">
            <Link
              href="/"
              className="flex-1 h-9 px-3 rounded-[4px] border border-white/20 bg-white/[0.06] hover:bg-white/[0.14] text-[12.5px] font-medium text-white/90 hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              Public site <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 h-9 px-3 rounded-[4px] border border-gold/40 bg-gold/15 hover:bg-gold/25 text-[12.5px] font-medium text-gold hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="lg:hidden sticky top-0 z-40 h-16 bg-navy text-white px-4 flex items-center justify-between border-b border-white/12 no-print">
        <Link href="/">
          <NivaraLogo tone="light" compact />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="w-10 h-10 inline-flex items-center justify-center border border-white/20 rounded-[4px]"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-x-0 top-16 bottom-0 bg-navy text-white z-40 overflow-y-auto p-4 space-y-1 no-print">
          {navItems.map((item) => {
            const Icon = ICON_MAP[item.icon];
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-[4px] text-[15px]",
                  active ? "bg-white/15 text-white" : "text-white/75"
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 text-gold text-[15px] mt-4 border-t border-white/12 pt-5"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex-1 lg:pl-64 min-w-0">
        <div className="bg-white border-b border-hairline px-6 md:px-10 h-16 flex items-center justify-between no-print">
          <p className="text-[13.5px] text-ink-muted">
            Signed in as <strong className="text-navy font-medium">{user.full_name}</strong>
          </p>
          <span className="text-[12px] font-medium px-2.5 py-0.5 rounded-[3px] bg-teal-tint text-teal border border-teal/20">
            {user.mode === "supabase" ? "Supabase Connected" : "Active Session"}
          </span>
        </div>
        <main className="p-6 md:p-10 max-w-[1280px]">{children}</main>
      </div>
    </div>
  );
}

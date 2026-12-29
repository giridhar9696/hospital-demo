"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, UserRound, ShieldCheck } from "lucide-react";
import { Button } from "@/frontend/components/common/button";

export default function LoginForm({ demoEnabled }: {demoEnabled:boolean}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      router.push(data.redirect);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  async function quickDemo(role: "patient" | "admin") {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoRole: role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign-in unavailable.");
        return;
      }
      router.push(data.redirect);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[32px] font-light text-navy tracking-[-0.02em] mb-2">
          Sign in to Nivarana
        </h1>
        <p className="text-[14.5px] text-ink-muted">
          Access your upcoming appointments, diagnostic reports, or administration console.
        </p>
      </div>

      {/* Quick portal access */}
      {demoEnabled && <div className="bg-canvas border border-hairline rounded-[6px] p-4 space-y-3">
        <p className="text-[12px] font-medium uppercase tracking-[0.1em] text-teal">
          Quick portal access
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <Button type="button" variant="secondary" size="sm" disabled={loading} onClick={() => quickDemo("patient")}>
            <UserRound className="w-4 h-4" /> Patient Portal
          </Button>
          <Button type="button" variant="secondary" size="sm" disabled={loading} onClick={() => quickDemo("admin")}>
            <ShieldCheck className="w-4 h-4" /> Admin Console
          </Button>
        </div>
      </div>}

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="li-email">
            Email address
          </label>
          <input
            id="li-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="patient@nivaranahospital.example"
            className="w-full h-11 px-3.5 border border-hairline-strong rounded-[4px] text-[15px]"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[13px] font-medium text-ink-strong" htmlFor="li-pass">
              Password
            </label>
            <Link href="/forgot-password" className="text-[12.5px] text-teal hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            id="li-pass"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full h-11 px-3.5 border border-hairline-strong rounded-[4px] text-[15px]"
          />
        </div>
        {error && <p className="text-[13.5px] text-[#9E2A2B]">{error}</p>}
        <Button type="submit" disabled={loading} className="w-full h-11">
          {loading ? "Signing in..." : "Sign in"} <ArrowRight className="w-4 h-4" />
        </Button>
      </form>

      <p className="text-[14px] text-ink-muted">
        New patient?{" "}
        <Link href="/register" className="font-medium text-navy hover:text-teal underline underline-offset-4">
          Create a patient account
        </Link>
      </p>
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/frontend/components/common/button";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to register.");
        return;
      }
      if (data.requires_confirmation) { setMessage("Account created. Check your email to confirm your account, then sign in."); return; }
      router.push(data.redirect);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-[32px] font-light text-navy tracking-[-0.02em] mb-2">
          Patient registration
        </h1>
        <p className="text-[14.5px] text-ink-muted">
          Create a patient account to book appointments and access medical reports.
        </p>
      </div>

      {message && <p role="status" className="text-teal">{message}</p>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="rg-name">Full name</label>
          <input
            id="rg-name"
            type="text"
            required
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            placeholder="Your full name"
            className="w-full h-11 px-3.5 border border-hairline-strong rounded-[4px] text-[15px]"
          />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="rg-email">Email address</label>
          <input
            id="rg-email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
            className="w-full h-11 px-3.5 border border-hairline-strong rounded-[4px] text-[15px]"
          />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="rg-phone">Mobile number</label>
          <input
            id="rg-phone"
            type="tel"
            required
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+91 98450 00000"
            className="w-full h-11 px-3.5 border border-hairline-strong rounded-[4px] text-[15px]"
          />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="rg-pass">Password</label>
          <input
            id="rg-pass"
            type="password"
            required
            minLength={6}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="At least 6 characters"
            className="w-full h-11 px-3.5 border border-hairline-strong rounded-[4px] text-[15px]"
          />
        </div>
        {error && <p className="text-[13.5px] text-[#9E2A2B]">{error}</p>}
        <Button type="submit" disabled={loading} className="w-full h-11">
          {loading ? "Creating account..." : "Create account"} <ArrowRight className="w-4 h-4" />
        </Button>
      </form>

      <p className="text-[14px] text-ink-muted">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-navy hover:text-teal underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}

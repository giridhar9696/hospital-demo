"use client";

import { useState } from "react";
import { CheckCircle2, ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/frontend/components/common/button";
import { BeamState } from "@/frontend/components/common/beam-state";
import { formatINR, getTodayISO } from "@/lib/utils";

export function PackageBookCard({
  packageId,
  packageName,
  offerPrice,
  originalPrice,
}: {
  packageId: string;
  packageName: string;
  offerPrice: number;
  originalPrice: number;
}) {
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [bookingRef, setBookingRef] = useState("");

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/packages/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          package_id: packageId,
          preferred_date: date,
          patient_name: name,
          patient_email: email,
          patient_phone: phone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to reserve package");
        return;
      }
      setBookingRef(data.booking.booking_ref);
    } catch {
      setError("Network error. Please retry.");
    } finally {
      setLoading(false);
    }
  }

  if (bookingRef) {
    return (
      <div className="bg-white border border-hairline rounded-[6px] p-8 space-y-4">
        <CheckCircle2 className="w-7 h-7 text-teal" />
        <h2 className="font-display text-[22px] font-medium text-navy">Package reserved</h2>
        <p className="text-[14.5px] text-ink leading-relaxed">
          Your booking for <strong>{packageName}</strong> is confirmed under reference{" "}
          <strong className="text-navy">{bookingRef}</strong> for {date}.
        </p>
        <Link href="/patient/packages" className={buttonVariants({ variant: "secondary", className: "w-full" })}>
          View in Patient Portal
        </Link>
      </div>
    );
  }

  return (
    <div className="sticky top-[128px]">
      <BeamState active={loading} size="pulse-inner" colorVariant="ocean" strength={0.65} borderRadius={6}>
        <form
          onSubmit={handleBook}
          aria-busy={loading}
          className="bg-white border border-hairline rounded-[6px] p-7 space-y-4"
        >
          <div className="pb-4 border-b border-hairline">
            <p className="text-[12px] uppercase tracking-[0.08em] text-ink-muted mb-1">Package price</p>
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-[32px] font-medium text-navy tabular-nums">{formatINR(offerPrice)}</span>
              <span className="text-[14px] text-ink-muted line-through tabular-nums">{formatINR(originalPrice)}</span>
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">Preferred date</label>
            <input
              type="date"
              min={getTodayISO()}
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">Patient name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">Phone</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98450 00000"
              className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            />
          </div>

          {error && <p className="text-[13px] text-[#9E2A2B]">{error}</p>}
          <Button type="submit" disabled={loading} className="w-full h-12">
            {loading ? "Confirming reservation…" : "Reserve health checkup"}
            <ArrowRight className="w-4 h-4" />
          </Button>
          <p className="text-[12px] text-ink-muted leading-relaxed">
            Your reservation syncs immediately to the Patient Portal and scheduling desk.
          </p>
        </form>
      </BeamState>
    </div>
  );
}

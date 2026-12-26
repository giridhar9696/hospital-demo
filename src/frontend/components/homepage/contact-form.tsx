"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/frontend/components/common/button";
import { BeamState } from "@/frontend/components/common/beam-state";

export function ContactForm({ compact = false }: { compact?: boolean }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "General Enquiry",
    message: "",
  });
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMsg("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus("error");
        setErrorMsg(data.error || "Please check all fields and try again.");
        return;
      }
      setStatus("success");
      setForm({ name: "", email: "", phone: "", subject: "General Enquiry", message: "" });
    } catch {
      setStatus("error");
      setErrorMsg("Network error. Please try again.");
    }
  }

  if (status === "success") {
    return (
      <div className="bg-surface border border-hairline p-8 rounded-[6px] flex flex-col items-start gap-3">
        <CheckCircle2 className="w-6 h-6 text-teal" />
        <h3 className="font-display text-[20px] font-medium text-navy">Enquiry received</h3>
        <p className="text-[15px] text-ink leading-relaxed">
          Thank you for reaching out to Nivarana Hospital. Our patient relations desk typically responds within one business day.
        </p>
        <Button variant="secondary" size="sm" onClick={() => setStatus("idle")} className="mt-2">
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <BeamState
      active={status === "submitting"}
      size="pulse-inner"
      colorVariant="ocean"
      strength={0.65}
      duration={2.4}
      borderRadius={6}
    >
      <form
        onSubmit={handleSubmit}
        aria-busy={status === "submitting"}
        className="space-y-4 bg-canvas border border-hairline rounded-[6px] p-7 md:p-9"
      >
        <div className={compact ? "grid grid-cols-1 sm:grid-cols-2 gap-4" : "grid grid-cols-1 md:grid-cols-2 gap-4"}>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="cf-name">
              Full name
            </label>
            <input
              id="cf-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Your full name"
              className="w-full h-11 px-3.5 bg-white border border-hairline-strong rounded-[4px] text-[15px] text-ink-strong placeholder:text-ink-muted/60 focus:border-teal focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="cf-phone">
              Phone number
            </label>
            <input
              id="cf-phone"
              type="tel"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+91 98450 00000"
              className="w-full h-11 px-3.5 bg-white border border-hairline-strong rounded-[4px] text-[15px] text-ink-strong placeholder:text-ink-muted/60 focus:border-teal focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="cf-email">
              Email address
            </label>
            <input
              id="cf-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="w-full h-11 px-3.5 bg-white border border-hairline-strong rounded-[4px] text-[15px] text-ink-strong placeholder:text-ink-muted/60 focus:border-teal focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="cf-subject">
              Subject
            </label>
            <select
              id="cf-subject"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="w-full h-11 px-3.5 bg-white border border-hairline-strong rounded-[4px] text-[15px] text-ink-strong focus:border-teal focus:outline-none"
            >
              <option value="General Enquiry">General enquiry</option>
              <option value="Appointment Assistance">Appointment assistance</option>
              <option value="Health Package Booking">Health package booking</option>
              <option value="Corporate Wellness">Corporate wellness</option>
              <option value="Feedback">Feedback</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="cf-message">
            Message
          </label>
          <textarea
            id="cf-message"
            required
            rows={compact ? 3 : 4}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder="How can our care team assist you?"
            className="w-full p-3.5 bg-white border border-hairline-strong rounded-[4px] text-[15px] text-ink-strong placeholder:text-ink-muted/60 focus:border-teal focus:outline-none resize-y"
          />
        </div>

        {status === "error" && (
          <p className="text-[13.5px] text-[#9E2A2B]">{errorMsg}</p>
        )}

        <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Button type="submit" disabled={status === "submitting"}>
            {status === "submitting" ? "Sending enquiry…" : "Send enquiry"}
            <ArrowRight className="w-4 h-4" />
          </Button>
          <span className="text-[12.5px] text-ink-muted">
            For urgent medical care, call our 24/7 emergency desk.
          </span>
        </div>
      </form>
    </BeamState>
  );
}

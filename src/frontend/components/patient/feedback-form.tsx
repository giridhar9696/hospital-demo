"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/frontend/components/common/button";
import { BeamState } from "@/frontend/components/common/beam-state";

export function FeedbackForm({
  appointments,
}: {
  appointments: { id: string; reference: string; doctor_name: string; department_name: string }[];
}) {
  const router = useRouter();
  const [appointmentId, setAppointmentId] = useState(appointments[0]?.id || "");
  const [overallRating, setOverallRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const apt = appointments.find((a) => a.id === appointmentId);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointment_id: appointmentId || undefined,
          doctor_name: apt?.doctor_name,
          department_name: apt?.department_name,
          overall_rating: overallRating,
          service_rating: serviceRating,
          comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit feedback.");
        return;
      }
      setDone(true);
      setComment("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <BeamState active={busy} size="pulse-inner" colorVariant="ocean" strength={0.6} borderRadius={6} className="max-w-2xl">
    <form onSubmit={handleSubmit} aria-busy={busy} className="bg-white border border-hairline rounded-[6px] p-7 space-y-5">
      {done && (
        <div className="bg-teal-tint/60 border border-teal/30 p-3.5 rounded-[4px] flex items-center gap-2 text-[14px] text-navy">
          <CheckCircle2 className="w-4 h-4 text-teal" />
          Feedback submitted for moderation. Thank you.
        </div>
      )}
      {appointments.length > 0 && (
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1.5">Completed appointment</label>
          <select
            value={appointmentId}
            onChange={(e) => setAppointmentId(e.target.value)}
            className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
          >
            {appointments.map((a) => (
              <option key={a.id} value={a.id}>{a.reference} · {a.doctor_name} ({a.department_name})</option>
            ))}
          </select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1.5">Overall rating</label>
          <select value={overallRating} onChange={(e) => setOverallRating(Number(e.target.value))} className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]">
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1.5">Service rating</label>
          <select value={serviceRating} onChange={(e) => setServiceRating(Number(e.target.value))} className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]">
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="block text-[13px] font-medium text-ink-strong mb-1.5">Written review</label>
        <textarea
          required
          minLength={10}
          rows={4}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share how your consultation and hospital visit went…"
          className="w-full p-3.5 border border-hairline-strong rounded-[4px] text-[14.5px]"
        />
      </div>
      {error && <p className="text-[13.5px] text-[#9E2A2B]">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? "Submitting..." : "Submit feedback"}</Button>
    </form>
    </BeamState>
  );
}

"use client";

import { useEffect, useState } from "react";
import type { PatientSummary } from "@/types/clinical";
import { formatDate } from "@/lib/utils";

export function PatientSummaryView({ visitId }: { visitId: string }) {
  const [summary, setSummary] = useState<PatientSummary | null>(null); const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/consultations/${visitId}?summary=true`, { cache: "no-store", signal: controller.signal }).then(async (response) => {
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Patient summary unavailable."); return data;
    }).then(({ summary }) => setSummary(summary)).catch((e) => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [visitId]);
  return <div className="max-w-3xl mx-auto space-y-6 text-navy print:text-black">
    <div className="no-print flex flex-wrap items-center gap-4"><a href={`/staff/consultations/${visitId}`} className="text-teal underline">Back to consultation</a><button type="button" disabled={!summary} onClick={() => window.print()} className="rounded bg-teal text-white text-sm px-4 py-2 disabled:opacity-50">Print approved summary</button></div>
    {error && <p role="alert" className="no-print text-red-700">{error}</p>}
    {!summary ? <p className="no-print">{error ? "No patient summary loaded." : "Loading approved patient summary…"}</p> : <article className="patient-summary space-y-6 break-words">
      <header className="border-b border-hairline pb-4"><p className="text-xl font-semibold">Nivarana Hospital</p><h1 className="text-2xl mt-2 font-semibold">Consultation summary</h1></header>
      <section className="text-sm space-y-1"><h2 className="text-lg font-semibold">{summary.patient.full_name}</h2><p>Patient ID {summary.patient.patient_code}</p><p>{summary.patient.date_of_birth ? `Date of birth ${formatDate(summary.patient.date_of_birth)}` : "Date of birth not recorded"}{summary.patient.gender ? ` · ${summary.patient.gender}` : ""}</p>
        <p>Consultation date {formatDate(summary.visit_date)}</p><p>Doctor {summary.doctor.full_name}{summary.doctor.registration_number ? ` · Registration ${summary.doctor.registration_number}` : ""}</p><p>Visit {summary.visit_id}</p>
      </section>
      <section><h2 className="text-lg font-semibold mb-2">Patient summary</h2><p className="whitespace-pre-wrap">{summary.patient_summary}</p></section>
      <section><h2 className="text-lg font-semibold mb-2">Follow-up</h2><p className="whitespace-pre-wrap">{summary.follow_up}</p></section>
      {summary.amendments?.map((m) => <section key={m.id} className="border-t border-hairline pt-4 space-y-2"><h2 className="text-lg font-semibold">Approved amendment</h2><p className="text-sm">{m.author_name} · {new Date(m.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p>{m.patient_summary && <p className="whitespace-pre-wrap">{m.patient_summary}</p>}{m.follow_up && <p className="whitespace-pre-wrap">Follow-up addition — {m.follow_up}</p>}</section>)}
      <footer className="text-xs border-t border-hairline pt-3">Approved and finalized by {summary.doctor.full_name} · {new Date(summary.finalized_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</footer>
    </article>}
  </div>;
}

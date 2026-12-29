"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { CLINICAL_FIELDS, emptyClinicalBody } from "@/types/clinical";
import type { ClinicalBody, ClinicalCommand, Consultation } from "@/types/clinical";
import { formatDate } from "@/lib/utils";

const labels: Record<keyof ClinicalBody, string> = { history: "Relevant history", allergies: "Allergies and reactions", symptoms: "Presenting symptoms", findings: "Examination and findings", assessment: "Clinical assessment", advice: "Clinical advice", internal_notes: "Internal notes", patient_summary: "Patient summary", follow_up: "Patient follow-up instructions" };
const inputClass = "w-full rounded border border-hairline p-3 text-sm bg-white";
const buttonClass = "rounded bg-teal px-4 py-2 text-sm text-white disabled:opacity-50";
async function call<T>(id: string, command?: ClinicalCommand, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/consultations/${id}`, { cache: "no-store", method: command ? "POST" : "GET", headers: { "Content-Type": "application/json" }, body: command ? JSON.stringify(command) : undefined, signal });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Consultation unavailable. Your text has been kept.");
  return data;
}
function SavedFields({ body }: { body: Partial<ClinicalBody> }) {
  return <dl className="space-y-3">{CLINICAL_FIELDS.filter((key) => body[key]).map((key) => <div key={key}><dt className="font-medium text-sm">{labels[key]}</dt><dd className="whitespace-pre-wrap break-words text-sm">{body[key]}</dd></div>)}</dl>;
}
export function ConsultationEditor({ visitId }: { visitId: string }) {
  const [context, setContext] = useState<Consultation | null>(null); const [comparison, setComparison] = useState<Consultation | null>(null);
  const [body, setBody] = useState<ClinicalBody>(emptyClinicalBody); const [version, setVersion] = useState(0);
  const [approved, setApproved] = useState(false); const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [pendingFinal, setPendingFinal] = useState<ClinicalCommand | null>(null);
  const [amendment, setAmendment] = useState(""); const [reason, setReason] = useState("");
  const [publicSummary, setPublicSummary] = useState(""); const [publicFollow, setPublicFollow] = useState(""); const [amendApproved, setAmendApproved] = useState(false);
  const amendKey = useRef("");
  function adopt(saved: Consultation) {
    setContext(saved); setBody({ ...emptyClinicalBody(), ...saved.note?.body }); setVersion(saved.note?.version || 0);
    setDirty(false); setApproved(false); setPendingFinal(null); setComparison(null);
  }
  useEffect(() => {
    const controller = new AbortController();
    call<{ consultation: Consultation }>(visitId, undefined, controller.signal).then(({ consultation }) => adopt(consultation))
      .catch((e) => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [visitId]);
  useEffect(() => {
    if (!dirty) return;
    const leave = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  const finalized = context?.note?.status === "final";
  const editable = context?.visit.status === "in_consultation" && !finalized && !pendingFinal && !busy;
  async function compare() {
    setBusy(true); setError("");
    const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 15000);
    try { const result = await call<{ consultation: Consultation }>(visitId, undefined, controller.signal); setComparison(result.consultation); }
    catch (e) { setError(controller.signal.aborted ? "Connection timed out. Your entered text is retained." : (e as Error).message); }
    finally { clearTimeout(timeout); setBusy(false); }
  }
  async function save(finalize: boolean) {
    const command: ClinicalCommand = finalize && pendingFinal ? pendingFinal : { action: finalize ? "finalize" : "draft", body, version, request_id: crypto.randomUUID(), approved: finalize && approved };
    if (finalize) setPendingFinal(command);
    setBusy(true); setError(""); setNotice("");
    const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      await call(visitId, command, controller.signal);
      const result = await call<{ consultation: Consultation }>(visitId, undefined, controller.signal); adopt(result.consultation);
      setNotice(finalize ? "Consultation finalized and completed. Payment records are unchanged." : "Draft saved. It can be recovered after reload.");
    } catch (e) { setError(controller.signal.aborted ? "Save response interrupted. Your text is retained. Retry the same finalization or compare the saved version." : (e as Error).message); }
    finally { clearTimeout(timeout); setBusy(false); }
  }
  async function amend(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setNotice(""); amendKey.current ||= crypto.randomUUID();
    const command: ClinicalCommand = { action: "amend", request_id: amendKey.current, version, approved: amendApproved, amendment, reason,
      patient_summary: publicSummary || null, follow_up: publicFollow || null };
    const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      await call(visitId, command, controller.signal);
      const result = await call<{ consultation: Consultation }>(visitId, undefined, controller.signal); adopt(result.consultation);
      setAmendment(""); setReason(""); setPublicSummary(""); setPublicFollow(""); setAmendApproved(false); amendKey.current = "";
      setNotice("Amendment recorded. The original finalized note is unchanged.");
    } catch (e) { setError(controller.signal.aborted ? "Amendment response interrupted. Keep the same text and retry, or compare the saved version." : (e as Error).message); }
    finally { clearTimeout(timeout); setBusy(false); }
  }
  return <div className="no-print space-y-6 text-navy">
    <header><a href="/staff" className="text-sm text-teal underline">Back to my queue</a><h1 className="mt-3 text-3xl font-semibold">Consultation</h1></header>
    {error && <p role="alert" className="rounded border border-red-200 bg-white p-3 text-red-700">{error}</p>}
    {notice && <p role="status" className="text-teal">{notice}</p>}
    {!context ? <button type="button" className={buttonClass} disabled={busy} onClick={async () => { setBusy(true); try { const result = await call<{ consultation: Consultation }>(visitId); adopt(result.consultation); setError(""); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}>Load consultation</button> : <>
      <section className="rounded border border-hairline bg-white p-4 space-y-1"><h2 className="text-xl font-semibold">{context.patient.full_name} · {context.patient.patient_code}</h2>
        <p className="text-sm">{context.patient.date_of_birth ? `DOB ${formatDate(context.patient.date_of_birth)}` : "DOB not recorded"} · {context.patient.gender || "Gender not recorded"}</p>
        <p className="text-sm">{context.doctor.full_name} · {formatDate(context.visit.date)} · {context.visit.status.replaceAll("_", " ")}</p>
        <p className="text-sm text-ink-muted">{context.note ? `${context.note.status === "final" ? "Finalized" : "Saved draft"} version ${context.note.version} · ${new Date(context.note.updated_at).toLocaleString()}` : "No saved notes yet"}{dirty ? " · Unsaved changes" : ""}</p>
        <p className="text-xs text-ink-muted">Visit {visitId}</p>
      </section>
      <details className="rounded border border-hairline bg-white p-4"><summary className="cursor-pointer font-medium">Previously finalized consultations ({context.history.length})</summary>
        <div className="mt-4 space-y-5">{!context.history.length && <p className="text-sm">No previous finalized notes are recorded. Confirm history and allergies with the patient.</p>}
          {context.history.map((n) => <article key={n.id} className="border-t border-hairline pt-3 space-y-3"><h3 className="font-semibold">{formatDate(n.finalized_at)} · {n.author_name}</h3><SavedFields body={n.body} />
            {n.amendments.map((m, i) => <div key={i} className="text-sm whitespace-pre-wrap"><p className="font-medium">Amendment · {m.author_name} · {new Date(m.created_at).toLocaleString()}</p><p>{m.reason}</p><p>{m.body}</p></div>)}
          </article>)}
        </div>
      </details>
      {comparison && <section className="rounded border border-teal bg-white p-4 space-y-3"><h2 className="text-lg font-semibold">Latest saved version for comparison</h2><p className="text-sm">{comparison.note?.status || "No note"} · Version {comparison.note?.version || 0} · {comparison.visit.status.replaceAll("_", " ")}</p><SavedFields body={comparison.note?.body || {}} />
        {!!comparison.amendments.length && <p className="text-sm">{comparison.amendments.length} saved amendments. Replace the displayed version to view them.</p>}
        <button type="button" className={buttonClass} onClick={() => { adopt(comparison); setError(""); setNotice("Loaded saved version. Previously entered text was replaced."); }}>Replace my entered text with this saved version</button>
      </section>}
      <section className="rounded border border-hairline bg-white p-5 space-y-4"><h2 className="text-xl font-semibold">Clinical record {finalized ? "— finalized" : "— draft"}</h2>
        {!finalized && context.visit.status !== "in_consultation" && <p role="status" className="text-sm">Start this patient’s consultation from the queue before recording notes.</p>}
        <p className="text-sm text-ink-muted">Clinical fields below are internal. Only the separately approved patient summary and follow-up are printed.</p>
        <div className="grid md:grid-cols-2 gap-4">{CLINICAL_FIELDS.filter((key) => key !== "patient_summary" && key !== "follow_up").map((key) => <label key={key} className="text-sm space-y-1"><span>{labels[key]}</span><textarea className={inputClass} rows={4} maxLength={6000} value={body[key]} readOnly={!editable} onChange={(e) => { setBody({ ...body, [key]: e.target.value }); setDirty(true); setApproved(false); }} /></label>)}</div>
      </section>
      <section className="rounded border border-teal bg-white p-5 space-y-4"><h2 className="text-xl font-semibold">Patient-facing text</h2>
        {(["patient_summary", "follow_up"] as const).map((key) => <label key={key} className="block text-sm space-y-1"><span>{labels[key]} {finalized ? "" : "(required for finalization)"}</span><textarea className={inputClass} rows={5} maxLength={6000} value={body[key]} readOnly={!editable} onChange={(e) => { setBody({ ...body, [key]: e.target.value }); setDirty(true); setApproved(false); }} /></label>)}
        {!finalized && <label className="flex items-start gap-2 text-sm"><input type="checkbox" disabled={!editable} checked={approved} onChange={(e) => setApproved(e.target.checked)} />I reviewed and approve this patient summary and follow-up for the patient printout. Finalizing completes this consultation and locks the original note.</label>}
        <div className="flex flex-wrap gap-3">{!finalized && <>
          <button type="button" className={buttonClass} disabled={!editable} onClick={() => save(false)}>Save draft</button>
          <button type="button" className={buttonClass} disabled={busy || (!pendingFinal && (!editable || !approved || !body.patient_summary.trim() || !body.follow_up.trim()))} onClick={() => save(true)}>{pendingFinal ? "Retry same finalization" : "Finalize and complete consultation"}</button>
        </>}
          <button type="button" className="text-teal underline text-sm disabled:opacity-50" disabled={busy} onClick={compare}>Load latest saved version for comparison</button>
          {finalized && context.note?.print_snapshot && <a href={`/staff/consultations/${visitId}/summary`} className={buttonClass}>Open approved patient summary</a>}
        </div>
        {pendingFinal && <p className="text-sm">Finalization request retained. Retry it unchanged, or compare and explicitly load the saved version before editing.</p>}
      </section>
      {finalized && <section className="rounded border border-hairline bg-white p-5 space-y-5"><h2 className="text-xl font-semibold">Append-only amendments</h2>
        <p className="text-sm text-ink-muted">The original version remains unchanged. Patient-facing additions print alongside it as dated amendments.</p>
        {context.amendments.map((m) => <article key={m.id} className="border-t border-hairline pt-3 space-y-1 text-sm"><p className="font-medium">{m.author_name || m.author_id} · {new Date(m.created_at).toLocaleString()}</p><p>Reason — {m.reason}</p><p className="whitespace-pre-wrap break-words">{m.body}</p>{m.patient_summary && <p className="whitespace-pre-wrap">Patient summary addition — {m.patient_summary}</p>}{m.follow_up && <p className="whitespace-pre-wrap">Follow-up addition — {m.follow_up}</p>}</article>)}
        <form onSubmit={amend} className="space-y-3"><fieldset disabled={busy} className="space-y-3">
          <label className="block text-sm">Amendment (internal clinical record)<textarea className={inputClass} required maxLength={6000} rows={4} value={amendment} onChange={(e) => { setAmendment(e.target.value); setDirty(true); }} /></label>
          <label className="block text-sm">Reason<textarea className={inputClass} required minLength={5} maxLength={300} value={reason} onChange={(e) => { setReason(e.target.value); setDirty(true); }} /></label>
          <label className="block text-sm">Patient summary addition (optional)<textarea className={inputClass} maxLength={6000} value={publicSummary} onChange={(e) => { setPublicSummary(e.target.value); setAmendApproved(false); setDirty(true); }} /></label>
          <label className="block text-sm">Follow-up addition (optional)<textarea className={inputClass} maxLength={6000} value={publicFollow} onChange={(e) => { setPublicFollow(e.target.value); setAmendApproved(false); setDirty(true); }} /></label>
          {(publicSummary || publicFollow) && <label className="flex gap-2 text-sm"><input type="checkbox" required checked={amendApproved} onChange={(e) => setAmendApproved(e.target.checked)} />I approve these additions for the patient printout.</label>}
          <button className={buttonClass} disabled={busy || (!!(publicSummary || publicFollow) && !amendApproved)}>Record amendment</button>
        </fieldset></form>
        {amendKey.current && error && <button type="button" className="text-sm text-teal underline" disabled={busy} onClick={async () => {
          setBusy(true); const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 15000);
          try { const result = await call<{ consultation: Consultation }>(visitId, undefined, controller.signal); adopt(result.consultation);
            setAmendment(""); setReason(""); setPublicSummary(""); setPublicFollow(""); setAmendApproved(false); amendKey.current = ""; setError("");
            setNotice("Saved amendments reloaded. A new empty amendment request is ready.");
          } catch (e) { setError(controller.signal.aborted ? "Connection timed out. Your amendment text is retained." : (e as Error).message); }
          finally { clearTimeout(timeout); setBusy(false); }
        }}>Reload saved record and start a new amendment (clears entered amendment)</button>}
      </section>}
    </>}
  </div>;
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { FormEvent } from "react";
import type { QueueAction, QueueDay, QueueVisit } from "@/types/queue";
import { formatDate } from "@/lib/utils";

const fieldClass = "w-full rounded border border-hairline bg-white px-3 py-2 text-sm";
const buttonClass = "rounded bg-teal px-3 py-2 text-sm text-white disabled:opacity-50";
type Doctor = { id: string; full_name: string };
async function request<T>(url: string, signal: AbortSignal, body?: unknown): Promise<T> {
  const response = await fetch(url, { signal, cache: "no-store", method: body ? "POST" : "GET", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Queue unavailable. Refresh and retry.");
  return data;
}
function when(value: string | null) { return value ? `${formatDate(value.slice(0, 10))} ${value.slice(11, 16)}` : "Unscheduled"; }

export function QueueBoard({ doctors, today, doctorMode = false }: { doctors: Doctor[]; today: string; doctorMode?: boolean }) {
  const [date, setDate] = useState(today); const [doctorId, setDoctorId] = useState("");
  const [queue, setQueue] = useState<QueueDay | null>(null); const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState(""); const [actionError, setActionError] = useState(""); const [notice, setNotice] = useState("");
  const [alert, setAlert] = useState(""); const [selected, setSelected] = useState<QueueVisit | null>(null);
  const [action, setAction] = useState<QueueAction>("arrive"); const [reason, setReason] = useState("");
  const [targetDoctor, setTargetDoctor] = useState(""); const [targetDate, setTargetDate] = useState(today);
  const [time, setTime] = useState(""); const [slots, setSlots] = useState<{ time: string; available: boolean }[]>([]);
  const [slotError, setSlotError] = useState(""); const [slotsBusy, setSlotsBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false); const [saving, setSaving] = useState(false);
  const seen = useRef<{ context: string; id: number } | null>(null);
  useEffect(() => {
    const controller = new AbortController(); let timer: ReturnType<typeof setTimeout>;
    const context = `${date}/${doctorId}`; setQueue(null); setError("");
    async function load() {
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const { queue: next } = await request<{ queue: QueueDay }>(`/api/queue?date=${date}${doctorId ? `&doctor_id=${doctorId}` : ""}`, controller.signal);
        if (controller.signal.aborted) return;
        const newest = Math.max(0, ...next.events.map((e) => e.id));
        if (seen.current?.context === context && next.events.some((e) => e.id > seen.current!.id && ["arrive", "reassign"].includes(e.action))) {
          setAlert("A patient arrived or was assigned to this queue. Review the saved waiting list.");
        }
        seen.current = { context, id: newest }; setQueue(next); setError("");
      } catch (e) { if (!controller.signal.aborted) setError((e as Error).message); else if (!stopped) setError("Connection timed out. Refresh to reconnect. Displayed records may be outdated."); }
      finally { clearTimeout(timeout); if (!controller.signal.aborted) timer = setTimeout(load, 5000); }
    }
    let stopped = false;
    const reconnect = () => setRefresh((v) => v + 1);
    window.addEventListener("online", reconnect); window.addEventListener("focus", reconnect); void load();
    return () => { stopped = true; controller.abort(); clearTimeout(timer); window.removeEventListener("online", reconnect); window.removeEventListener("focus", reconnect); };
  }, [date, doctorId, refresh]);
  useEffect(() => {
    const controller = new AbortController(); setSlots([]); setTime(""); setSlotError("");
    if (!selected || !["move", "reassign"].includes(action)) { setSlotsBusy(false); return () => controller.abort(); }
    const id = action === "reassign" ? targetDoctor : selected.doctor_id;
    if (!id || !targetDate) return () => controller.abort();
    setSlotsBusy(true);
    request<{ slots: { time: string; available: boolean }[] }>(`/api/slots?doctorId=${id}&date=${targetDate}`, controller.signal)
      .then(({ slots }) => { setSlots(slots); setSlotsBusy(false); })
      .catch((e) => { if (!controller.signal.aborted) { setSlotError(e.message); setSlotsBusy(false); } });
    return () => controller.abort();
  }, [selected, action, targetDoctor, targetDate]);
  function choose(v: QueueVisit, a: QueueAction) {
    setSelected(v); setAction(a); setReason(""); setConfirmed(false); setTargetDoctor(v.doctor_id);
    setTargetDate(v.queue_at?.slice(0, 10) || date); setActionError(""); setNotice("");
  }
  async function save(e: FormEvent) {
    e.preventDefault(); if (!selected) return; setSaving(true); setActionError("");
    const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      await request("/api/queue", controller.signal, { visit_id: selected.id, version: selected.queue_version, action, reason, confirmed,
        ...(action === "move" || action === "reassign" ? { doctor_id: targetDoctor, date: targetDate, time } : {}) });
      setNotice("Queue change saved."); setSelected(null); setRefresh((v) => v + 1);
    } catch (e) { setActionError(controller.signal.aborted ? "Save response was interrupted. Refresh and inspect the visit before retrying." : (e as Error).message); setRefresh((v) => v + 1); }
    finally { clearTimeout(timeout); setSaving(false); }
  }
  const active = queue?.visits.filter((v) => !["cancelled", "completed"].includes(v.status)) || [];
  const first = (v: QueueVisit) => active.find((x) => x.doctor_id === v.doctor_id && x.status === "waiting" && !x.queue_skipped)?.id === v.id;
  const reasonNeeded = ["skip", "move", "reassign", "urgent", "routine", "cancel"].includes(action);
  const stale = selected && queue?.visits.find((v) => v.id === selected.id)?.queue_version !== selected.queue_version;
  return <div className="space-y-5 text-navy">
    <header><h1 className="text-3xl font-semibold">{doctorMode ? "My consultation queue" : "Arrivals and queue"}</h1><p className="mt-2 text-sm text-ink-muted">Arrivals are confirmed by reception. Urgent priority follows clinical staff direction.</p></header>
    <div className="flex flex-wrap gap-4 items-end rounded border border-hairline bg-white p-4">
      <label className="text-sm">Queue date<input className={fieldClass} type="date" value={date} disabled={saving} onChange={(e) => { setDate(e.target.value); setSelected(null); setAlert(""); }} /></label>
      {!doctorMode && <label className="text-sm flex-1 min-w-48">Doctor<select className={fieldClass} value={doctorId} disabled={saving} onChange={(e) => { setDoctorId(e.target.value); setSelected(null); setAlert(""); }}><option value="">All doctors</option>{doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}</select></label>}
      <button type="button" className={buttonClass} onClick={() => setRefresh((v) => v + 1)}>Refresh saved queue</button>
    </div>
    <p className="text-xs text-ink-muted">Updates every five seconds. {queue ? `Last confirmed ${new Date(queue.server_time).toLocaleTimeString()}.` : "Loading saved queue…"}</p>
    {error && <p role="alert" className="text-red-700">{error} Displayed records may be outdated. Use refresh to reconnect.</p>}
    {alert && <div role="status" className="rounded border border-teal bg-teal-tint p-3">{alert} <button type="button" className="underline" onClick={() => setAlert("")}>Dismiss alert</button></div>}
    {notice && <p role="status" className="text-teal">{notice}</p>}
    {selected && <form onSubmit={save} className="rounded border border-teal bg-white p-5 space-y-3">
      <h2 className="text-lg font-semibold">{action.replaceAll("_", " ")} · {selected.patient_name} · {selected.patient_code}</h2>
      <p className="text-sm">{selected.doctor_name} · {when(selected.queue_at)}</p>
      {stale && <p role="alert" className="text-red-700">This visit changed. Close this action and select its current row.</p>}
      {action === "arrive" && <label className="flex gap-2 text-sm"><input type="checkbox" required checked={confirmed} disabled={saving} onChange={(e) => setConfirmed(e.target.checked)} />I confirmed the patient’s identity and arrival. A late arrival uses the next available slot.</label>}
      {reasonNeeded && <label className="block text-sm">Reason {action === "urgent" && "and clinical staff direction"}<textarea className={fieldClass} value={reason} minLength={5} maxLength={300} required disabled={saving} onChange={(e) => setReason(e.target.value)} /></label>}
      {(action === "move" || action === "reassign") && <div className="grid sm:grid-cols-3 gap-3">
        {action === "reassign" && <label className="text-sm">Assign doctor<select required className={fieldClass} disabled={saving} value={targetDoctor} onChange={(e) => setTargetDoctor(e.target.value)}>{doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}</select></label>}
        <label className="text-sm">New date<input type="date" required className={fieldClass} disabled={saving} value={targetDate} onChange={(e) => setTargetDate(e.target.value)} /></label>
        <label className="text-sm">Available slot<select required className={fieldClass} disabled={saving || slotsBusy} value={time} onChange={(e) => setTime(e.target.value)}><option value="">{slotsBusy ? "Loading…" : "Choose slot"}</option>{slots.map((s) => <option key={s.time} disabled={!s.available} value={s.time}>{s.time}{!s.available ? " · Booked" : ""}</option>)}</select></label>
        {slotError && <p role="alert" className="text-red-700 text-sm">{slotError}</p>}
        <p className="text-xs sm:col-span-3">Original timing stays traceable. Existing payments and consultation charges are retained for separate review.</p>
      </div>}
      {action === "cancel" && <p className="text-sm">Cancellation releases the slot. Recorded payments remain for separate refund handling.</p>}
      {actionError && <p role="alert" className="text-red-700">{actionError}</p>}
      <div className="flex gap-3"><button className={buttonClass} disabled={saving || !!stale || !!error || !queue}>{saving ? "Saving…" : "Save queue change"}</button><button type="button" disabled={saving} className="text-teal underline" onClick={() => setSelected(null)}>Close action</button></div>
    </form>}
    <section className="rounded border border-hairline bg-white p-4 space-y-4"><h2 className="text-xl font-semibold">Scheduled and arrived patients</h2>
      {queue && !active.length && <p className="text-sm text-ink-muted">No active visits for this date. Reception prepares a visit from a booking before check-in.</p>}
      {active.map((v) => <article key={v.id} className="border-t border-hairline pt-4 space-y-2">
        <h3 className="font-semibold">{v.patient_name} · {v.patient_code}{v.urgent ? " · Urgent override" : ""}</h3>
        <p className="text-sm">{v.doctor_name} · {when(v.queue_at)} · {v.status.replaceAll("_", " ")} · {v.arrived_at ? "Arrived" : "Not arrived"}{v.queue_skipped ? " · Skipped" : ""}</p>
        {v.original_scheduled_at !== v.queue_at && <p className="text-xs text-ink-muted">Original booking {when(v.original_scheduled_at)}</p>}
        <div className="flex flex-wrap gap-3 text-sm">
          {doctorMode && <Link className="text-teal underline" href={`/staff/consultations/${v.id}`}>{v.status === "in_consultation" ? "Open consultation notes" : "View patient history"}</Link>}
          {doctorMode ? <button type="button" className={buttonClass} disabled={saving || !!error || v.status !== "waiting" || v.queue_skipped || !first(v) || active.some((x) => x.doctor_id === v.doctor_id && x.status === "in_consultation")} onClick={() => choose(v, "start")}>Start consultation</button>
            : ["registered", "waiting"].includes(v.status) && <>
              {!v.arrived_at && <button type="button" className={buttonClass} disabled={saving || !!error} onClick={() => choose(v, "arrive")}>Confirm arrival</button>}
              {([v.queue_skipped ? "resume" : "skip", "move", "reassign", v.urgent ? "routine" : "urgent", "cancel"] as QueueAction[]).map((a) => <button type="button" key={a} className="text-teal underline disabled:opacity-50" disabled={saving || !!error} onClick={() => choose(v, a)}>{a === "urgent" ? "Urgent override" : a === "routine" ? "Remove urgent override" : a === "reassign" ? "Reassign doctor" : a[0].toUpperCase() + a.slice(1)}</button>)}
            </>}
        </div>
      </article>)}
    </section>
    {!!queue?.visits.some((v) => ["cancelled", "completed"].includes(v.status)) && <section className="text-sm space-y-2"><h2 className="font-semibold">Completed and cancelled visits</h2>{queue.visits.filter((v) => ["cancelled", "completed"].includes(v.status)).map((v) => <p key={v.id}>{v.patient_name} · {v.patient_code} · {when(v.queue_at)} · {v.status}{doctorMode && <Link className="ml-3 text-teal underline" href={`/staff/consultations/${v.id}`}>View clinical record</Link>}</p>)}</section>}
  </div>;
}

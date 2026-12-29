"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { FormEvent, ReactNode } from "react";
import type { ReceptionBooking, ReceptionDay, ReceptionPatient } from "@/types/reception";
import { formatDate, formatINR, formatTime12h } from "@/lib/utils";

const inputClass = "w-full rounded border border-hairline bg-white px-3 py-2 text-sm text-navy";
const actionClass = "rounded bg-teal px-4 py-2 text-sm font-medium text-white disabled:opacity-50 disabled:cursor-not-allowed";
const panelClass = "rounded border border-hairline bg-white p-5 space-y-4";
type Doctor = { id: string; full_name: string; department_name?: string };
type Slot = { time: string; available: boolean };
class HttpError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function api<T>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { method: body === undefined ? "GET" : "POST", cache: "no-store",
    headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), signal });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new HttpError(data.error || "Records could not be loaded. Please retry.", response.status);
  return data;
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1 text-sm text-navy"><span>{label}</span>{children}</label>;
}
function PatientDetails({ patient }: { patient: ReceptionPatient }) {
  return <div className="rounded bg-teal-tint p-3 text-sm space-y-1">
    <p className="font-semibold text-navy">{patient.full_name} · {patient.patient_code}</p>
    <p>{patient.phone} · {patient.date_of_birth ? formatDate(patient.date_of_birth) : "Date of birth not recorded"}</p>
    <p>{patient.email || "No email"} · {patient.profile_linked ? "Portal account linked" : "No portal account"}</p>
  </div>;
}
function PatientLookup({ onSelect, disabled = false }: { onSelect: (p: ReceptionPatient) => void; disabled?: boolean }) {
  const [query, setQuery] = useState("");
  const [patients, setPatients] = useState<ReceptionPatient[]>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function search(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setSearched(false); setPatients([]);
    try { const result = await api<{ patients: ReceptionPatient[] }>(`/api/reception/patients?q=${encodeURIComponent(query.trim())}`);
      setPatients(result.patients); setSearched(true);
    } catch (error) { setError((error as Error).message); } finally { setBusy(false); }
  }
  return <div className="space-y-3">
    <form onSubmit={search} className="flex items-end gap-2">
      <div className="flex-1"><Field label="Find by patient ID, name or phone"><input className={inputClass} value={query} minLength={2} maxLength={100} required disabled={disabled || busy} onChange={(e) => { setQuery(e.target.value); setPatients([]); setSearched(false); }} /></Field></div>
      <button className={actionClass} disabled={disabled || busy}>{busy ? "Searching…" : "Search"}</button>
    </form>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {searched && !patients.length && <p className="text-sm text-ink-muted">No matching records. Check another detail before registering a new patient.</p>}
    {patients.length > 0 && <ul className="max-h-64 overflow-auto divide-y divide-hairline border border-hairline rounded">
      {patients.map((p) => <li key={p.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <div><p className="font-medium">{p.full_name} · {p.patient_code}</p><p>{p.phone} · {p.date_of_birth ? formatDate(p.date_of_birth) : "DOB not recorded"}</p></div>
        <button type="button" className="underline text-teal disabled:opacity-50" disabled={disabled || !p.is_active} onClick={() => onSelect(p)}>{p.is_active ? "Use record" : "Inactive"}</button>
      </li>)}
    </ul>}
    <p className="text-xs text-ink-muted">A shared name or phone does not establish identity. Confirm details with the patient.</p>
  </div>;
}
const emptyRegistration = { full_name: "", phone: "", email: "", date_of_birth: "", gender: "Prefer not to say", address: "", emergency_contact_name: "", emergency_contact_phone: "" };
function Registration({ onSaved, today }: { onSaved: (p: ReceptionPatient) => void; today: string }) {
  const [details, setDetails] = useState(emptyRegistration);
  const requestId = useRef("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); requestId.current ||= crypto.randomUUID();
    try { const result = await api<{ patient: ReceptionPatient }>("/api/reception/patients", { ...details, request_id: requestId.current });
      onSaved(result.patient); setDetails(emptyRegistration); requestId.current = "";
    } catch (error) { setError((error as Error).message); } finally { setBusy(false); }
  }
  const textField = (name: keyof typeof details, label: string, maxLength: number, type = "text", required = false) => <Field label={label} key={name}>
    <input className={inputClass} value={details[name]} type={type} maxLength={maxLength} required={required} max={type === "date" ? today : undefined}
      onChange={(e) => setDetails({ ...details, [name]: e.target.value })} />
  </Field>;
  return <details className="border-t border-hairline pt-4"><summary className="cursor-pointer text-teal font-medium">Register a new patient</summary>
    <form onSubmit={save} className="mt-4 space-y-3"><fieldset disabled={busy} className="grid sm:grid-cols-2 gap-3">
      {textField("full_name", "Full name", 100, "text", true)}{textField("phone", "Phone", 20, "tel", true)}
      {textField("date_of_birth", "Date of birth (optional)", 10, "date")}{textField("email", "Email (optional)", 254, "email")}
      <Field label="Gender"><select className={inputClass} value={details.gender} onChange={(e) => setDetails({ ...details, gender: e.target.value })}>{["Female", "Male", "Other", "Prefer not to say"].map((g) => <option key={g}>{g}</option>)}</select></Field>
      {textField("address", "Address (optional)", 300)}{textField("emergency_contact_name", "Emergency contact name (optional)", 100)}{textField("emergency_contact_phone", "Emergency contact phone (optional)", 20, "tel")}
    </fieldset>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <p className="text-xs text-ink-muted">Registration creates a patient ID. Email and a portal account are optional.</p>
      <button className={actionClass} disabled={busy}>{busy ? "Saving…" : "Save patient record"}</button>
    </form>
  </details>;
}

export function ReceptionDesk({ doctors, today }: { doctors: Doctor[]; today: string }) {
  const [tab, setTab] = useState<"walk_in" | "online">("walk_in");
  const [date, setDate] = useState(today);
  const [doctorId, setDoctorId] = useState("");
  const [revision, setRevision] = useState(0);
  const [day, setDay] = useState<ReceptionDay>({ appointments: [], visits: [] });
  const [dayBusy, setDayBusy] = useState(true);
  const [dayError, setDayError] = useState("");
  const [patient, setPatient] = useState<ReceptionPatient | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotTime, setSlotTime] = useState("");
  const [slotBusy, setSlotBusy] = useState(false);
  const [slotError, setSlotError] = useState("");
  const [booking, setBooking] = useState<ReceptionBooking | null>(null);
  const [linkReason, setLinkReason] = useState("");
  const [filter, setFilter] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const requestId = useRef("");
  // After an uncertain response, keep the same request and its inputs for a safe retry.
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    const controller = new AbortController(); setDayBusy(true); setDayError(""); setDay({ appointments: [], visits: [] });
    api<{ day: ReceptionDay }>(`/api/reception/day?date=${date}${doctorId ? `&doctor_id=${doctorId}` : ""}`, undefined, controller.signal)
      .then(({ day }) => { setDay(day); setDayBusy(false); })
      .catch((e) => { if (!controller.signal.aborted) { setDayError(e.message); setDayBusy(false); } });
    return () => controller.abort();
  }, [date, doctorId, revision]);
  useEffect(() => {
    const controller = new AbortController(); setSlots([]); setSlotError("");
    if (!doctorId || !date) { setSlotBusy(false); return () => controller.abort(); }
    setSlotBusy(true);
    api<{ slots: Slot[] }>(`/api/slots?doctorId=${doctorId}&date=${date}`, undefined, controller.signal)
      .then(({ slots }) => { setSlots(slots); setSlotBusy(false); })
      .catch((e) => { if (!controller.signal.aborted) { setSlotError(e.message); setSlotBusy(false); } });
    return () => controller.abort();
  }, [date, doctorId, revision]);

  function reset() { setPatient(null); setBooking(null); setConfirmed(false); setSlotTime(""); setLinkReason(""); setError(""); setSuccess(""); setAttempted(false); requestId.current = ""; }
  function selectPatient(p: ReceptionPatient) { setPatient(p); setConfirmed(false); }
  function review(a: ReceptionBooking) {
    reset(); setBooking(a); setPatient({ id: a.patient_id, patient_code: a.patient_code, full_name: a.patient_name, phone: a.patient_phone,
      email: a.email, date_of_birth: a.date_of_birth, gender: a.gender, is_active: a.is_active, profile_linked: a.profile_linked });
  }
  async function saveVisit(e: FormEvent) {
    e.preventDefault(); if (!patient || !confirmed) return;
    setSaving(true); setError(""); setSuccess(""); setAttempted(true); requestId.current ||= crypto.randomUUID();
    try {
      await api("/api/reception/visits", booking ? { kind: "online", appointment_id: booking.id, patient_id: patient.id, identity_confirmed: confirmed, link_reason: linkReason }
        : { kind: "walk_in", request_id: requestId.current, patient_id: patient.id, doctor_id: doctorId, date, slot_time: slotTime, identity_confirmed: confirmed });
      setSuccess("Visit created. The patient has not been marked arrived."); setRevision((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof HttpError && [400, 409].includes(e.status)) {
        setAttempted(false); requestId.current = "";
        if (e.status === 409) { if (!booking) setSlotTime(""); setRevision((v) => v + 1); }
      }
    } finally { setSaving(false); }
  }
  const rows = day.appointments.filter((a) => a.booking_source === "online" && `${a.reference} ${a.patient_name} ${a.patient_phone} ${a.patient_code}`.toLowerCase().includes(filter.toLowerCase()));
  const arrived = day.visits.filter((v) => v.arrived_at && v.status !== "cancelled");
  const identityPanel = patient && <>
    <PatientDetails patient={patient} />
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={attempted || saving} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" />I have confirmed this patient’s identity and selected record with them.</label>
  </>;
  return <div className="space-y-6 text-navy">
    <header><h1 className="text-3xl font-semibold">Reception</h1><p className="mt-2 text-ink-muted">Find the right patient record and prepare their consultation visit.</p><Link href="/reception/queue" className="inline-block mt-3 text-teal underline">Open arrivals and queue</Link></header>
    <div className={panelClass}>
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Consultation date"><input className={inputClass} type="date" required value={date} disabled={saving || attempted} onChange={(e) => { setDate(e.target.value); setSlotTime(""); setBooking(null); if (tab === "online") { setPatient(null); setConfirmed(false); } }} /></Field>
        <div className="min-w-56 flex-1"><Field label="Doctor"><select className={inputClass} value={doctorId} disabled={saving || attempted} onChange={(e) => { setDoctorId(e.target.value); setSlotTime(""); setBooking(null); if (tab === "online") { setPatient(null); setConfirmed(false); } }}>
          <option value="">All doctors / choose for a walk-in</option>{doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}{d.department_name ? ` · ${d.department_name}` : ""}</option>)}
        </select></Field></div>
        <button type="button" className="text-sm text-teal underline" disabled={saving} onClick={() => setRevision((v) => v + 1)}>Refresh records</button>
      </div>
      {!doctors.length && <p role="status" className="text-sm">No active doctors. An administrator needs to configure doctors and schedules before booking.</p>}
      {dayError && <p role="alert" className="text-sm text-red-700">{dayError}</p>}
      <p className="text-sm text-ink-muted">{dayBusy ? "Loading day…" : `${day.appointments.length} bookings · ${day.visits.filter((v) => v.status === "registered" && !v.arrived_at).length} visits prepared, not arrived · ${arrived.length} arrived`}</p>
    </div>
    <div className="flex gap-2 border-b border-hairline pb-3" aria-label="Reception entry type">
      {([['walk_in', 'Walk-in'], ['online', 'Online bookings']] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={tab === value} disabled={saving || attempted} className={tab === value ? actionClass : "px-4 py-2 text-sm text-teal underline disabled:opacity-50"} onClick={() => { reset(); setTab(value); }}>{label}</button>)}
    </div>
    {(error || success) && <div className={panelClass}>
      {error && <p role="alert" className="text-red-700">{error} Retry the same save, or start a new task after checking the day’s records.</p>}
      {success && <p role="status" className="text-teal">{success}</p>}
    </div>}
    {(attempted || patient || booking) && <button type="button" className="text-sm underline text-teal" disabled={saving} onClick={reset}>Start another reception task</button>}
    {tab === "walk_in" ? <div className="grid xl:grid-cols-2 gap-5">
      <section className={panelClass}><h2 className="text-xl font-semibold">1. Find or register patient</h2>
        <PatientLookup onSelect={selectPatient} disabled={attempted || saving} />
        {!attempted && !saving && <Registration today={today} onSaved={selectPatient} />}
      </section>
      <form onSubmit={saveVisit} className={panelClass}><h2 className="text-xl font-semibold">2. Prepare walk-in visit</h2>
        {!patient && <p className="text-sm text-ink-muted">Select a patient record to continue.</p>}{identityPanel}
        <Field label="Available consultation slot"><select className={inputClass} required value={slotTime} disabled={!doctorId || slotBusy || saving || attempted} onChange={(e) => setSlotTime(e.target.value)}>
          <option value="">{slotBusy ? "Loading slots…" : "Choose a slot"}</option>
          {slots.map((s) => <option key={s.time} value={s.time} disabled={!s.available}>{formatTime12h(s.time)}{!s.available ? " · Booked" : ""}</option>)}
        </select></Field>
        {slotError && <p role="alert" className="text-sm text-red-700">{slotError}</p>}
        {doctorId && !slotBusy && !slotError && !slots.some((s) => s.available) && <p className="text-sm">No available slots. Choose another doctor or date.</p>}
        <p className="text-sm text-ink-muted">The slot is reserved when saved. Consultation payment remains payable at the hospital.</p>
        <button className={actionClass} disabled={saving || !!success || !patient || !confirmed || !slotTime || !doctorId}>{saving ? "Saving…" : attempted ? "Retry same visit" : "Create walk-in visit"}</button>
      </form>
    </div> : <div className="grid xl:grid-cols-2 gap-5">
      <section className={panelClass}><h2 className="text-xl font-semibold">Online bookings</h2>
        <Field label="Filter by reference, patient ID, name or phone"><input className={inputClass} value={filter} onChange={(e) => setFilter(e.target.value)} /></Field>
        {!dayBusy && !dayError && !rows.length && <p className="text-sm text-ink-muted">No matching online bookings for this date and doctor.</p>}
        <ul className="divide-y divide-hairline">{!dayBusy && rows.map((a) => <li key={a.id} className="py-3 space-y-1 text-sm">
          <p className="font-semibold">{formatTime12h(a.slot_time)} · {a.patient_name}</p><p>{a.reference} · {a.patient_code}</p><p>{a.doctor_name} · {a.patient_phone}</p>
          <p>{a.visit_id ? `Visit ${a.visit_status?.replaceAll("_", " ")}${a.arrived_at ? " · Arrived" : " · Not arrived"}` : a.status} · {a.payment_status.replaceAll("_", " ")}</p>
          <button type="button" className="text-teal underline disabled:opacity-50" disabled={saving || attempted || !!a.visit_id || !a.is_active || !["pending", "confirmed"].includes(a.status)} onClick={() => review(a)}>{a.visit_id ? "Visit already prepared" : "Review booking"}</button>
        </li>)}</ul>
      </section>
      <section className={panelClass}><h2 className="text-xl font-semibold">Verify booked patient</h2>
        {!booking ? <p className="text-sm text-ink-muted">Choose a booking to review its patient record.</p> : <>
          <p className="text-sm">{booking.reference} · {formatTime12h(booking.slot_time)} · {booking.doctor_name}</p>
          <p className="text-sm">Consultation fee {formatINR(booking.consultation_fee)} · {booking.payment_status.replaceAll("_", " ")}</p>
          {!booking.profile_linked && !attempted && <details className="border border-hairline rounded p-3"><summary className="text-sm text-teal cursor-pointer">Guest already has a patient record?</summary>
            <div className="mt-3"><PatientLookup onSelect={selectPatient} disabled={saving} /></div>
            <p className="mt-3 text-xs text-ink-muted">This links only this booking to the confirmed record. Both patient records remain in the system.</p>
          </details>}
          <form onSubmit={saveVisit} className="space-y-4">{identityPanel}
            {patient && patient.id !== booking.patient_id && <Field label="Reason for linking this guest booking"><textarea className={inputClass} required minLength={5} maxLength={300} value={linkReason} disabled={saving || attempted} onChange={(e) => setLinkReason(e.target.value)} /></Field>}
            <button className={actionClass} disabled={saving || !!success || dayBusy || !!dayError || !patient || !confirmed}>{saving ? "Saving…" : attempted ? "Retry same visit" : "Create visit from booking"}</button>
          </form>
        </>}
      </section>
    </div>}
    <section className={panelClass}><h2 className="text-xl font-semibold">Prepared visits</h2>
      <p className="text-sm text-ink-muted">Open arrivals and queue to confirm arrival and manage these visits.</p>
      {!dayBusy && !day.visits.length && <p className="text-sm">No visits prepared for the selected day.</p>}
      <ul className="divide-y divide-hairline">{!dayBusy && day.visits.map((v) => <li key={v.id} className="py-2 text-sm">{v.slot_time ? `${formatTime12h(v.slot_time)} · ` : ""}{v.patient_name} · {v.patient_code} · {v.doctor_name} · {v.status.replaceAll("_", " ")} · {v.arrived_at ? "Arrived" : "Not arrived"}</li>)}</ul>
    </section>
  </div>;
}

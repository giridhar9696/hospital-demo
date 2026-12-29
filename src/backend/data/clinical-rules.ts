import type { NivaraStore, SessionUser } from "../../types/index";
import type { ClinicalBody, ClinicalCommand, ClinicalNote, Consultation, PatientSummary } from "../../types/clinical";

const fields = ["history", "allergies", "symptoms", "findings", "assessment", "advice", "internal_notes", "patient_summary", "follow_up"] as const;
export class ClinicalError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export function parseClinicalCommand(value: unknown): ClinicalCommand {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ClinicalError(400, "Invalid consultation request.");
  const x = value as Record<string, unknown>;
  if (!["draft", "finalize", "amend"].includes(String(x.action)) || typeof x.request_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x.request_id)
    || !Number.isInteger(x.version) || (x.version as number) < 0 || typeof x.approved !== "boolean") throw new ClinicalError(400, "Check the save request and version.");
  const result: ClinicalCommand = { action: x.action as ClinicalCommand["action"], request_id: x.request_id, version: x.version as number, approved: x.approved };
  if (result.action === "amend") {
    if (typeof x.amendment !== "string" || !x.amendment.trim() || x.amendment.length > 6000 || typeof x.reason !== "string" || x.reason.trim().length < 5 || x.reason.length > 300) throw new ClinicalError(400, "Provide the amendment and a reason of at least five characters.");
    result.amendment = x.amendment.trim(); result.reason = x.reason.trim();
    for (const key of ["patient_summary", "follow_up"] as const) {
      if (x[key] != null && (typeof x[key] !== "string" || !(x[key] as string).trim() || (x[key] as string).length > 6000 || !x.approved)) throw new ClinicalError(400, "Approve any patient-facing amendment text.");
      result[key] = x[key] == null ? null : x[key] as string;
    }
  } else {
    if (!x.body || typeof x.body !== "object" || Array.isArray(x.body)) throw new ClinicalError(400, "Clinical fields are required.");
    const body = x.body as Record<string, unknown>;
    if (Object.keys(body).some((key) => !fields.includes(key as typeof fields[number])) || fields.some((key) => typeof body[key] !== "string" || (body[key] as string).length > 6000)) throw new ClinicalError(400, "Check clinical fields. Each field supports up to 6,000 characters.");
    result.body = Object.fromEntries(fields.map((key) => [key, body[key]])) as ClinicalBody;
    if (result.action === "finalize" && (!result.approved || !result.body.patient_summary.trim() || !result.body.follow_up.trim())) throw new ClinicalError(400, "Review and approve the patient summary and follow-up before finalizing.");
  }
  return result;
}
function assigned(store: NivaraStore, id: string, user: SessionUser) {
  const visit = store.reception_visits?.find((v) => v.id === id);
  const doctor = store.doctors.find((d) => d.id === visit?.doctor_id && d.profile_id === user.id && d.is_active);
  if (user.role !== "doctor" || !visit || !doctor) throw new ClinicalError(403, "Only the assigned doctor can access this consultation.");
  const patient = store.patients.find((p) => p.id === visit.patient_id);
  if (!patient) throw new ClinicalError(409, "Patient record unavailable.");
  return { visit, doctor, patient };
}
function audit(store: NivaraStore, user: SessionUser, action: string, id: string) {
  store.audit_logs.unshift({ id: crypto.randomUUID(), actor_name: user.full_name, actor_role: user.role, action, entity_type: "clinical_notes", entity_ref: id, created_at: new Date().toISOString() });
}
export function readClinicalContext(store: NivaraStore, id: string, user: SessionUser): Consultation {
  const { visit, doctor, patient } = assigned(store, id, user);
  const note = store.clinical_notes?.find((n) => n.visit_id === id) || null;
  audit(store, user, "READ_HISTORY", id);
  const author = (authorId: string) => store.profiles.find((p) => p.id === authorId)?.full_name || (authorId === user.id ? user.full_name : authorId);
  return { visit: { id, status: visit.status, queue_version: visit.queue_version || 0, date: visit.queue_at?.slice(0, 10) || store.appointments.find((a) => a.id === visit.appointment_id)?.appointment_date || visit.created_at.slice(0, 10) },
    patient: { id: patient.id, full_name: patient.full_name, patient_code: patient.patient_code, date_of_birth: patient.date_of_birth || null, gender: patient.gender || null },
    doctor: { id: doctor.id, full_name: doctor.full_name, registration_number: doctor.registration_number }, note,
    amendments: (store.clinical_amendments || []).filter((m) => m.note_id === note?.id).map((m) => ({ ...m, author_name: author(m.author_id) })),
    history: (store.clinical_notes || []).filter((n) => n.visit_id !== id && n.status === "final" && (n.finalized_at || "") <= (note?.finalized_at || new Date().toISOString()) && store.reception_visits?.some((v) => v.id === n.visit_id && v.patient_id === patient.id))
      .sort((a, b) => (b.finalized_at || "").localeCompare(a.finalized_at || "")).map((n) => ({ id: n.id, visit_id: n.visit_id, body: n.body, finalized_at: n.finalized_at!, author_name: author(n.author_id),
        amendments: (store.clinical_amendments || []).filter((m) => m.note_id === n.id).map((m) => ({ body: m.body, reason: m.reason, created_at: m.created_at, author_name: author(m.author_id) })) })) };
}
export function saveClinicalCommand(store: NivaraStore, id: string, raw: ClinicalCommand, user: SessionUser, now = new Date()): ClinicalNote {
  const { visit } = assigned(store, id, user); const input = parseClinicalCommand(raw);
  let note = store.clinical_notes?.find((n) => n.visit_id === id);
  if (input.action === "amend") {
    if (note?.status !== "final") throw new ClinicalError(409, "Only finalized notes can be amended.");
    const previous = store.clinical_amendments?.find((m) => m.request_key === input.request_id);
    if (previous) {
      if (previous.note_id !== note.id || previous.author_id !== user.id || previous.body !== input.amendment || previous.reason !== input.reason || previous.patient_summary !== input.patient_summary || previous.follow_up !== input.follow_up) throw new ClinicalError(400, "This amendment request was already used with different details.");
      return note;
    }
    (store.clinical_amendments ??= []).push({ id: crypto.randomUUID(), note_id: note.id, author_id: user.id, author_name: user.full_name, body: input.amendment!, reason: input.reason!, request_key: input.request_id,
      patient_summary: input.patient_summary || null, follow_up: input.follow_up || null, created_at: now.toISOString() });
    audit(store, user, "AMEND", id); return note;
  }
  if (note?.status === "final") {
    if (input.action === "finalize" && note.finalization_key === input.request_id && fields.every((key) => note!.body[key] === input.body![key])) return note;
    throw new ClinicalError(409, "Finalized notes require an amendment.");
  }
  if (visit.status !== "in_consultation") throw new ClinicalError(409, "Start the consultation before saving notes.");
  if ((note?.version || 0) !== input.version) throw new ClinicalError(409, "A newer draft exists. Keep your text and reload the saved version for comparison.");
  if (input.action === "finalize" && store.clinical_notes?.some((n) => n.finalization_key === input.request_id)) throw new ClinicalError(409, "Finalization request already used.");
  const context = readClinicalContext(store, id, user); const timestamp = now.toISOString();
  const saved: ClinicalNote = { id: note?.id || crypto.randomUUID(), visit_id: id, author_id: user.id, body: { ...input.body! }, version: (note?.version || 0) + 1,
    status: input.action === "finalize" ? "final" : "draft", finalized_at: input.action === "finalize" ? timestamp : null, finalization_key: input.action === "finalize" ? input.request_id : null,
    print_snapshot: input.action === "finalize" ? { patient: { full_name: context.patient.full_name, patient_code: context.patient.patient_code, date_of_birth: context.patient.date_of_birth, gender: context.patient.gender },
      doctor: { full_name: context.doctor.full_name, registration_number: context.doctor.registration_number }, visit_id: id, visit_date: context.visit.date, finalized_at: timestamp,
      patient_summary: input.body!.patient_summary, follow_up: input.body!.follow_up } : null,
    created_at: note?.created_at || timestamp, updated_at: timestamp };
  if (note) Object.assign(note, saved); else { (store.clinical_notes ??= []).push(saved); note = saved; }
  if (input.action === "finalize") {
    visit.status = "completed"; visit.queue_version = (visit.queue_version || 0) + 1;
    const appointment = store.appointments.find((a) => a.id === visit.appointment_id);
    if (appointment) { appointment.status = "completed"; appointment.status_history.push({ status: "completed", timestamp, note: "Consultation finalized" }); }
    (store.queue_events ??= []).push({ id: (store.queue_events?.at(-1)?.id || 0) + 1, visit_id: id, doctor_id: visit.doctor_id, action: "complete", created_at: timestamp });
  }
  audit(store, user, input.action === "finalize" ? "FINALIZE" : "SAVE_DRAFT", id);
  return note;
}
export function readPatientSummary(store: NivaraStore, id: string, user: SessionUser): PatientSummary {
  assigned(store, id, user);
  const n = store.clinical_notes?.find((n) => n.visit_id === id && n.status === "final");
  const s = n?.print_snapshot;
  if (!s) throw new ClinicalError(409, "No approved finalized patient summary is available.");
  audit(store, user, "PRINT_SUMMARY", id);
  return { patient: { full_name: s.patient.full_name, patient_code: s.patient.patient_code, date_of_birth: s.patient.date_of_birth, gender: s.patient.gender },
    doctor: { full_name: s.doctor.full_name, registration_number: s.doctor.registration_number }, visit_id: s.visit_id, visit_date: s.visit_date,
    patient_summary: s.patient_summary, follow_up: s.follow_up, finalized_at: s.finalized_at,
    amendments: (store.clinical_amendments || []).filter((m) => m.note_id === n!.id && (m.patient_summary !== null || m.follow_up !== null))
      .map((m) => ({ id: m.id, author_name: m.author_name || m.author_id, created_at: m.created_at, patient_summary: m.patient_summary, follow_up: m.follow_up })) };
}

import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { parseClinicalCommand, readClinicalContext, readPatientSummary, saveClinicalCommand } from "../src/backend/data/clinical-rules.ts";

const doctor = { id: "doc-profile", role: "doctor", full_name: "Dr Test", mode: "demo" };
const body = () => ({ history: "History INTERNAL", allergies: "Allergies INTERNAL", symptoms: "Symptoms INTERNAL", findings: "Findings INTERNAL", assessment: "Assessment INTERNAL", advice: "Advice INTERNAL", internal_notes: "SECRET_INTERNAL", patient_summary: "Approved patient text", follow_up: "Return in seven days" });
const command = (action = "draft", version = 0, extra = {}) => ({ action, version, request_id: randomUUID(), approved: action === "finalize", body: body(), ...extra });
function fixture() {
  return { doctors: [{ id: "d", profile_id: doctor.id, full_name: doctor.full_name, registration_number: "TEST-123", is_active: true }],
    patients: [{ id: "p", full_name: "Patient Test", patient_code: "P-100", date_of_birth: "2000-01-01", gender: "Other" }], profiles: [], audit_logs: [],
    appointments: [{ id: "a", appointment_date: "2026-12-28", status: "confirmed", status_history: [], payment_status: "pending" }], payments: [{ id: "pay", amount: 1234, status: "pending" }],
    reception_visits: [{ id: "v", patient_id: "p", doctor_id: "d", appointment_id: "a", status: "in_consultation", queue_at: "2026-12-28T10:00:00", arrived_at: "2026-12-28T04:30:00Z", created_at: "2026-12-28T04:30:00Z", queue_version: 3 }] };
}
test("clinical command boundaries reject missing, oversized and unapproved content", () => {
  for (const input of [null, [], {}, command("other"), command("draft", -1), command("draft", 0, { request_id: "bad" }), command("finalize", 0, { approved: false }), command("finalize", 0, { body: { ...body(), follow_up: " " } }), command("draft", 0, { body: { ...body(), secret: "unexpected" } }), command("draft", 0, { body: { ...body(), history: "x".repeat(6001) } }), command("draft", 0, { body: null })]) assert.throws(() => parseClinicalCommand(input));
  assert.equal(parseClinicalCommand(command()).body.patient_summary, body().patient_summary);
});
test("only the active assigned doctor can read, save or print clinical content", () => {
  const s = fixture();
  for (const user of [{ ...doctor, role: "receptionist" }, { ...doctor, role: "hospital_admin" }, { ...doctor, role: "patient" }, { ...doctor, id: "unassigned" }]) {
    assert.throws(() => readClinicalContext(s, "v", user), /assigned doctor/);
    assert.throws(() => saveClinicalCommand(s, "v", command(), user), /assigned doctor/);
    assert.throws(() => readPatientSummary(s, "v", user), /assigned doctor/);
  }
  s.doctors[0].is_active = false;
  assert.throws(() => readClinicalContext(s, "v", doctor), /assigned doctor/);
  s.doctors[0].is_active = true; s.patients = [];
  assert.throws(() => readClinicalContext(s, "v", doctor), /unavailable/);
});
test("saved drafts survive reload, stale drafts fail and drafting requires consultation start", () => {
  const s = fixture();
  s.reception_visits[0].status = "waiting";
  assert.throws(() => saveClinicalCommand(s, "v", command(), doctor), /Start/);
  s.reception_visits[0].status = "in_consultation";
  const n = saveClinicalCommand(s, "v", command(), doctor);
  assert.equal(n.version, 1);
  const reloaded = JSON.parse(JSON.stringify(s));
  assert.equal(readClinicalContext(reloaded, "v", doctor).note.body.internal_notes, "SECRET_INTERNAL");
  assert.throws(() => saveClinicalCommand(s, "v", command("draft", 0, { body: { ...body(), assessment: "STALE" } }), doctor), /newer draft/);
  assert.equal(s.clinical_notes[0].body.assessment, body().assessment);
  assert.equal(saveClinicalCommand(s, "v", command("draft", 1), doctor).version, 2);
  assert.throws(() => readPatientSummary(s, "v", doctor), /No approved/);
});
test("finalization is idempotent, completes once and preserves money and original content", () => {
  const s = fixture(); const financial = structuredClone(s.payments); const input = command("finalize");
  const finalized = structuredClone(saveClinicalCommand(s, "v", input, doctor));
  assert.equal(s.reception_visits[0].status, "completed");
  assert.equal(s.appointments[0].status, "completed");
  assert.equal(saveClinicalCommand(s, "v", input, doctor).id, finalized.id);
  assert.equal(s.queue_events.length, 1);
  assert.equal(s.clinical_notes.length, 1);
  assert.deepEqual(s.payments, financial);
  assert.equal(s.appointments[0].payment_status, "pending");
  assert.throws(() => saveClinicalCommand(s, "v", command("draft", 1), doctor), /amendment/);
  assert.throws(() => saveClinicalCommand(s, "v", command("finalize", 1), doctor), /amendment/);
  assert.deepEqual(s.clinical_notes[0], finalized);
  s.patients[0].full_name = "Changed later";
  assert.equal(readPatientSummary(s, "v", doctor).patient.full_name, "Patient Test");
});
test("amendments are attributed, retry safely and keep internal additions out of print", () => {
  const s = fixture();
  const amend = { action: "amend", version: 0, request_id: randomUUID(), approved: false, amendment: "INTERNAL_CORRECTION", reason: "Correct clinical detail", patient_summary: null, follow_up: null };
  assert.throws(() => saveClinicalCommand(s, "v", amend, doctor), /Only finalized/);
  saveClinicalCommand(s, "v", command("finalize"), doctor);
  const original = structuredClone(s.clinical_notes[0]);
  saveClinicalCommand(s, "v", amend, doctor); saveClinicalCommand(s, "v", amend, doctor);
  assert.equal(s.clinical_amendments.length, 1);
  assert.equal(s.clinical_amendments[0].author_id, doctor.id);
  assert.throws(() => saveClinicalCommand(s, "v", { ...amend, amendment: "Changed replay" }, doctor), /already used/);
  const publicAmend = { ...amend, request_id: randomUUID(), approved: true, patient_summary: "Approved correction", follow_up: "Return tomorrow" };
  saveClinicalCommand(s, "v", publicAmend, doctor);
  assert.deepEqual(s.clinical_notes[0], original);
  const print = readPatientSummary(s, "v", doctor);
  assert.equal(print.amendments.length, 1);
  assert.equal(print.amendments[0].patient_summary, "Approved correction");
  for (const sentinel of ["SECRET_INTERNAL", "INTERNAL_CORRECTION", "Correct clinical detail", "Assessment INTERNAL"]) assert.ok(!JSON.stringify(print).includes(sentinel));
  assert.ok(s.audit_logs.some((a) => a.action === "PRINT_SUMMARY"));
  assert.ok(!JSON.stringify(s.audit_logs).includes("SECRET_INTERNAL"));
  assert.throws(() => parseClinicalCommand({ ...publicAmend, approved: false }), /Approve/);
  assert.throws(() => parseClinicalCommand({ ...amend, amendment: "" }), /amendment/);
});
test("history exposes only finalized notes for this patient and records read audit", () => {
  const s = fixture();
  saveClinicalCommand(s, "v", command("finalize"), doctor);
  saveClinicalCommand(s, "v", { action: "amend", version: 0, request_id: randomUUID(), approved: false, amendment: "Historical correction", reason: "Clinical review" }, doctor);
  s.reception_visits.push({ ...s.reception_visits[0], id: "next", status: "in_consultation" });
  const ctx = readClinicalContext(s, "next", doctor);
  assert.equal(ctx.note, null); assert.equal(ctx.history.length, 1);
  assert.equal(ctx.history[0].amendments[0].body, "Historical correction");
  s.reception_visits[0].patient_id = "other";
  assert.equal(readClinicalContext(s, "next", doctor).history.length, 0);
});
test("a completed consultation cannot expose notes finalized later", () => {
  const s = fixture();
  saveClinicalCommand(s, "v", command("finalize"), doctor, new Date("2026-12-28T05:00:00Z"));
  s.reception_visits.push({ ...s.reception_visits[0], id: "later", status: "in_consultation" });
  saveClinicalCommand(s, "later", command("finalize"), doctor, new Date("2026-12-28T06:00:00Z"));
  assert.equal(readClinicalContext(s, "v", doctor).history.length, 0);
  assert.equal(readClinicalContext(s, "later", doctor).history.length, 1);
});

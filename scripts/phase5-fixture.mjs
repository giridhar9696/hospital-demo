// Shared synthetic data for API and browser rehearsals. No external accounts or providers.
import { createInitialSeed } from "../src/backend/data/seed.ts";
import { saveClinicalCommand } from "../src/backend/data/clinical-rules.ts";
import { randomUUID } from "node:crypto";

export const clinicalPreviewEmail = "phase5-doctor@example.test";
export const clinicalOtherEmail = "phase5-other@example.test";
export const clinicalPreviewVisit = "phase5-current-visit";
export function createClinicalFixture() {
  const store = createInitialSeed(); const timestamp = new Date().toISOString();
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const doc = store.doctors.find((d) => d.id === "doc-ananya"); doc.profile_id = "phase5-doctor-profile";
  store.doctors.find((d) => d.id === "doc-vikram").profile_id = "phase5-other-profile";
  for (const [id, email, name] of [[doc.profile_id, clinicalPreviewEmail, "Synthetic Clinical Doctor"], ["phase5-other-profile", clinicalOtherEmail, "Unassigned Clinical Doctor"]]) {
    store.profiles.push({ id, email, full_name: name, phone: "9999999900", role: "doctor", created_at: timestamp, updated_at: timestamp });
  }
  const user = { id: doc.profile_id, email: clinicalPreviewEmail, full_name: doc.full_name, role: "doctor", mode: "demo" };
  for (const [id, time] of [["phase5-history-visit", "09:00"], [clinicalPreviewVisit, "10:00"]]) {
    const appointmentId = `appointment-${id}`;
    store.appointments.push({ ...store.appointments[0], id: appointmentId, reference: id.toUpperCase(), patient_id: "pat-1", doctor_id: doc.id, doctor_name: doc.full_name,
      appointment_date: date, slot_time: time, status: "confirmed", payment_status: "pay_at_hospital", payment_method: "pay_at_hospital", status_history: [] });
    (store.reception_visits ??= []).push({ id, patient_id: "pat-1", doctor_id: doc.id, appointment_id: appointmentId, status: "in_consultation", arrived_at: timestamp, created_at: timestamp, queue_at: `${date}T${time}:00`, queue_version: 3 });
    if (id !== clinicalPreviewVisit) saveClinicalCommand(store, id, { action: "finalize", version: 0, request_id: randomUUID(), approved: true,
      body: { history: "Previously recorded synthetic history", allergies: "Prior allergy discussion recorded", symptoms: "Synthetic prior symptoms", findings: "Synthetic prior findings", assessment: "Synthetic prior assessment", advice: "Synthetic prior advice", internal_notes: "Prior internal note", patient_summary: "Prior approved summary", follow_up: "Prior follow-up" } }, user);
  }
  store.payments.push({ ...store.payments[0], id: "phase5-payment", reference_id: `appointment-${clinicalPreviewVisit}`, status: "pay_at_hospital", amount: 1500 });
  return store;
}

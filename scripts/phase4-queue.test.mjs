import test from "node:test";
import assert from "node:assert/strict";
import { applyQueueAction, queueRows } from "../src/backend/data/queue-rules.ts";

const now = new Date("2026-12-28T04:30:00Z"); // 10:00 in the hospital.
const reception = { id: "r", full_name: "Reception", role: "receptionist", mode: "demo" };
const doctor = { id: "d-profile", full_name: "Doctor", role: "doctor", mode: "demo" };
function fixture() {
  return { doctors: [{ id: "d", full_name: "Doctor", profile_id: "d-profile", is_active: true, department_id: "dep" }, { id: "d2", full_name: "Other doctor", profile_id: "d2-profile", is_active: true, department_id: "dep" }],
    patients: [{ id: "p", full_name: "Patient", patient_code: "P1", is_active: true }], audit_logs: [], payments: [{ status: "paid", amount: 100 }],
    appointments: [1, 2].map((n) => ({ id: `a${n}`, patient_id: "p", doctor_id: "d", appointment_date: "2026-12-28", slot_time: n === 1 ? "10:00" : "10:20", status: "confirmed", status_history: [], payment_status: "paid" })),
    reception_visits: [1, 2].map((n) => ({ id: `v${n}`, patient_id: "p", doctor_id: "d", appointment_id: `a${n}`, status: "registered", arrived_at: null, created_at: "2026-12-28T03:00:00Z" })) };
}
const input = (id, action, version = 0, extra = {}) => ({ visit_id: id, version, action, reason: "Staff confirmed reason", confirmed: true, ...extra });
test("arrival is confirmed once and stale retries do not duplicate alerts", () => {
  const s = fixture();
  assert.throws(() => applyQueueAction(s, input("v1", "arrive", 0, { confirmed: false }), reception, [], now), /Confirm identity/);
  applyQueueAction(s, input("v1", "arrive"), reception, [], now);
  assert.equal(s.reception_visits[0].status, "waiting");
  assert.throws(() => applyQueueAction(s, input("v1", "arrive"), reception, [], now), /queue changed/);
  assert.equal(s.queue_events.length, 1);
});
test("late arrival takes next available slot and preserves original timing and payments", () => {
  const s = fixture(); const payments = structuredClone(s.payments);
  const result = applyQueueAction(s, input("v1", "arrive"), reception, [{ time: "10:40", available: true }], new Date("2026-12-28T04:31:00Z"));
  assert.equal(result.queue_at, "2026-12-28T10:40:00");
  assert.equal(result.original_scheduled_at, "2026-12-28T10:00:00");
  assert.equal(s.appointments[0].slot_time, "10:40");
  assert.deepEqual(s.payments, payments);
  const full = fixture(); assert.throws(() => applyQueueAction(full, input("v1", "arrive"), reception, [], new Date("2026-12-28T04:31:00Z")), /No available slot/);
  assert.equal(full.reception_visits[0].arrived_at, null);
});
test("doctor ordering, urgent override, skip and one active consultation are enforced", () => {
  const s = fixture();
  applyQueueAction(s, input("v1", "arrive"), reception, [], now);
  applyQueueAction(s, input("v2", "arrive"), reception, [], now);
  assert.throws(() => applyQueueAction(s, input("v2", "start", 1), doctor, [], now), /ahead/);
  applyQueueAction(s, input("v2", "urgent", 1), reception, [], now);
  assert.equal(queueRows(s)[0].id, "v2");
  applyQueueAction(s, input("v2", "start", 2), doctor, [], now);
  assert.throws(() => applyQueueAction(s, input("v1", "start", 1), doctor, [], now), /active/);
  assert.throws(() => applyQueueAction(s, input("v1", "start", 1), { ...doctor, id: "d2-profile" }, [], now), /not permitted/);
  assert.throws(() => applyQueueAction(s, input("v1", "skip", 1), doctor, [], now), /not permitted/);
});
test("skip absent patient, reassign and cancel retain attributable history", () => {
  const s = fixture();
  assert.throws(() => applyQueueAction(s, input("v1", "skip", 0, { reason: "" }), reception, [], now), /reason/);
  applyQueueAction(s, input("v1", "skip"), reception, [], now);
  assert.equal(s.reception_visits[0].queue_skipped, true);
  applyQueueAction(s, input("v1", "resume", 1), reception, [], now);
  applyQueueAction(s, input("v1", "reassign", 2, { doctor_id: "d2", date: "2026-12-28", time: "11:00" }), reception, [{ time: "11:00", available: true }], now);
  assert.equal(s.reception_visits[0].doctor_id, "d2");
  assert.throws(() => applyQueueAction(s, input("v1", "move", 2), reception, [], now), /queue changed/);
  applyQueueAction(s, input("v1", "cancel", 3), reception, [], now);
  assert.equal(s.appointments[0].status, "cancelled");
  assert.equal(s.payments[0].status, "paid");
  assert.equal(s.audit_logs[0].details.reason, "Staff confirmed reason");
});
test("moving to another day resets arrival and removes urgent priority explicitly", () => {
  const s = fixture();
  applyQueueAction(s, input("v1", "arrive"), reception, [], now);
  applyQueueAction(s, input("v1", "urgent", 1), reception, [], now);
  applyQueueAction(s, input("v1", "routine", 2), reception, [], now);
  const moved = applyQueueAction(s, input("v1", "move", 3, { date: "2026-12-29", time: "11:00" }), reception, [{ time: "11:00", available: true }], now);
  assert.equal(moved.arrived_at, null);
  assert.equal(moved.status, "registered");
  assert.equal(moved.urgent, false);
  assert.equal(moved.original_scheduled_at, "2026-12-28T10:00:00");
});
test("missing, inactive, future and occupied visits fail without changing saved records", () => {
  const s = fixture();
  assert.throws(() => applyQueueAction(s, input("missing", "skip"), reception, [], now), /not found/);
  assert.throws(() => applyQueueAction(s, input("v1", "skip"), { ...reception, role: "patient" }, [], now), /not permitted/);
  s.patients[0].is_active = false;
  assert.throws(() => applyQueueAction(s, input("v1", "arrive"), reception, [], now), /inactive/);
  s.patients[0].is_active = true;
  assert.throws(() => applyQueueAction(s, input("v1", "arrive"), reception, [], new Date("2026-12-27T04:30:00Z")), /date/);
  assert.throws(() => applyQueueAction(s, input("v1", "reassign", 0, { doctor_id: "missing", date: "2026-12-28", time: "11:00" }), reception, [], now), /Choose/);
  assert.throws(() => applyQueueAction(s, input("v1", "move", 0, { date: "2026-12-28", time: "10:20" }), reception, [{ time: "10:20", available: true }], now), /unavailable/);
  assert.equal(s.reception_visits[0].status, "registered");
  assert.equal(s.audit_logs.length, 0);
});
test("cancelled visits cannot be edited and empty stores render safely", () => {
  const s = fixture();
  applyQueueAction(s, input("v1", "cancel"), reception, [], now);
  assert.throws(() => applyQueueAction(s, input("v1", "resume", 1), reception, [], now), /no longer editable/);
  assert.deepEqual(queueRows({ ...s, reception_visits: undefined }), []);
});

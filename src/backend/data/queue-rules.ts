import type { NivaraStore, SessionUser } from "../../types/index";
import type { QueueInput, QueueVisit } from "../../types/queue";

export class QueueError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export function hospitalNow(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
}
export function queueRows(store: NivaraStore): QueueVisit[] {
  return (store.reception_visits || []).map((v) => {
    const a = store.appointments.find((a) => a.id === v.appointment_id);
    const p = store.patients.find((p) => p.id === v.patient_id);
    const d = store.doctors.find((d) => d.id === v.doctor_id);
    const scheduled = a ? `${a.appointment_date}T${a.slot_time}:00` : null;
    return { ...v, patient_name: p?.full_name || "Patient", patient_code: p?.patient_code || "", doctor_name: d?.full_name || "Doctor", reference: a?.reference || null,
      queue_at: v.queue_at || scheduled, original_scheduled_at: v.original_scheduled_at || scheduled,
      queue_version: v.queue_version || 0, queue_skipped: v.queue_skipped || false, urgent: v.urgent || false };
  }).sort((a, b) => Number(b.urgent) - Number(a.urgent) || (a.queue_at || "").localeCompare(b.queue_at || "") || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}
// Demo mutations stay synchronous after availability is read; the live RPC is transactional.
export function applyQueueAction(store: NivaraStore, input: QueueInput, actor: SessionUser, slots: { time: string; available: boolean }[], now = new Date()): QueueVisit {
  const rows = queueRows(store); const row = rows.find((v) => v.id === input.visit_id);
  const v = store.reception_visits?.find((v) => v.id === input.visit_id);
  const a = store.appointments.find((a) => a.id === v?.appointment_id);
  const reception = ["super_admin", "hospital_admin", "receptionist"].includes(actor.role);
  const assigned = store.doctors.some((d) => d.id === row?.doctor_id && d.profile_id === actor.id && d.is_active);
  if (input.action === "start" ? actor.role !== "doctor" || !assigned : !reception) throw new QueueError(403, "This action is not permitted.");
  if (!row || !v) throw new QueueError(400, "Visit not found.");
  if (input.version !== row.queue_version) throw new QueueError(409, "The queue changed. Refresh before retrying.");
  if (!["registered", "waiting"].includes(v.status) || (a && !["pending", "confirmed"].includes(a.status))) throw new QueueError(409, "This visit is no longer editable.");
  if (!store.patients.some((p) => p.id === v.patient_id && p.is_active) || !store.doctors.some((d) => d.id === v.doctor_id && d.is_active)) throw new QueueError(409, "Patient or doctor is inactive.");
  if (["skip", "move", "reassign", "urgent", "routine", "cancel"].includes(input.action) && input.reason.trim().length < 5) throw new QueueError(400, "Record a reason of at least five characters.");
  const local = hospitalNow(now); const today = local.slice(0, 10);
  const next = { ...row }; let reschedule = false;
  if (input.action === "arrive") {
    if (!input.confirmed || row.arrived_at || (row.queue_at && row.queue_at.slice(0, 10) > today)) throw new QueueError(400, "Confirm identity and check the consultation date.");
    if (!row.queue_at || row.queue_at < local) {
      const slot = slots.find((s) => s.available && `${today}T${s.time}:00` >= local);
      if (!slot || !a) throw new QueueError(409, "No available slot for late arrival. Choose another doctor or date.");
      next.queue_at = `${today}T${slot.time}:00`; reschedule = true;
    }
    next.arrived_at = now.toISOString(); next.status = "waiting"; next.queue_skipped = false;
  } else if (input.action === "skip" || input.action === "resume") next.queue_skipped = input.action === "skip";
  else if (input.action === "urgent" || input.action === "routine") next.urgent = input.action === "urgent";
  else if (input.action === "cancel") next.status = "cancelled";
  else if (input.action === "move" || input.action === "reassign") {
    const target = input.action === "reassign" ? input.doctor_id : row.doctor_id;
    if (!a || !input.date || !input.time || !store.doctors.some((d) => d.id === target && d.is_active)) throw new QueueError(400, "Choose a doctor, date and slot.");
    if (!slots.some((s) => s.time === input.time && s.available) || store.appointments.some((x) => x.doctor_id === target && x.appointment_date === input.date && x.slot_time === input.time && ["pending", "confirmed", "completed"].includes(x.status))) throw new QueueError(409, "Slot is unavailable.");
    next.doctor_id = target!; next.queue_at = `${input.date}T${input.time}:00`; reschedule = true;
    if (input.date !== row.queue_at?.slice(0, 10)) { next.status = "registered"; next.arrived_at = null; next.queue_skipped = false; }
  } else if (input.action === "start") {
    const eligible = rows.filter((x) => x.doctor_id === row.doctor_id && x.status === "waiting" && !x.queue_skipped && x.queue_at?.slice(0, 10) === today);
    if (eligible[0]?.id !== row.id || rows.some((x) => x.doctor_id === row.doctor_id && x.status === "in_consultation")) throw new QueueError(409, "Another patient is ahead or a consultation is already active.");
    next.status = "in_consultation";
  }
  if (a && reschedule) {
    a.status_history.push({ status: a.status, timestamp: now.toISOString(), note: `${input.action}: ${input.reason || "Next available slot for late arrival"}. Previous ${a.doctor_id} ${a.appointment_date} ${a.slot_time}` });
    a.doctor_id = next.doctor_id; const d = store.doctors.find((d) => d.id === next.doctor_id)!;
    a.doctor_name = d.full_name; a.department_id = d.department_id; a.department_name = d.department_name || "";
    a.appointment_date = next.queue_at!.slice(0, 10); a.slot_time = next.queue_at!.slice(11, 16);
  }
  if (a && input.action === "cancel") { a.status = "cancelled"; a.status_history.push({ status: "cancelled", timestamp: now.toISOString(), note: input.reason }); }
  Object.assign(v, { status: next.status, doctor_id: next.doctor_id, arrived_at: next.arrived_at, queue_at: next.queue_at,
    original_scheduled_at: row.original_scheduled_at, urgent: next.urgent, queue_skipped: next.queue_skipped, queue_version: row.queue_version + 1 });
  next.queue_version++;
  (store.queue_events ??= []).push({ id: (store.queue_events?.at(-1)?.id || 0) + 1, visit_id: v.id, doctor_id: v.doctor_id, action: input.action, created_at: now.toISOString() });
  store.audit_logs.unshift({ id: `queue-${v.id}-${next.queue_version}`, actor_name: actor.full_name, actor_role: actor.role, action: input.action, entity_type: "visits", entity_ref: v.id,
    details: { reason: input.reason, before: row, after: next }, created_at: now.toISOString() });
  return next;
}

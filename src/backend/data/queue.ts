import type { SessionUser } from "@/types";
import type { QueueDay, QueueInput, QueueVisit } from "@/types/queue";
import { callDatabase } from "./database";
import { isDemoMode } from "./mode";
import { getStore, getAvailableSlots, mutateStore } from "./store";
import { applyQueueAction, hospitalNow, queueRows } from "./queue-rules";

export async function getQueueDay(date: string, doctorId: string | undefined, user: SessionUser): Promise<QueueDay> {
  if (!isDemoMode()) return callDatabase("queue_day", { p_date: date, p_doctor_id: doctorId || null });
  const store = await getStore();
  const permitted = (id: string) => (!doctorId || id === doctorId) && (user.role !== "doctor" || store.doctors.some((d) => d.id === id && d.profile_id === user.id));
  return { visits: queueRows(store).filter((v) => (v.queue_at?.slice(0, 10) || hospitalNow(new Date(v.created_at)).slice(0, 10)) === date && permitted(v.doctor_id)),
    events: (store.queue_events || []).filter((e) => hospitalNow(new Date(e.created_at)).slice(0, 10) === date && permitted(e.doctor_id)).slice(-100), server_time: new Date().toISOString() };
}
export async function changeQueue(input: QueueInput, user: SessionUser): Promise<QueueVisit> {
  if (!isDemoMode()) return callDatabase("queue_action", { p_visit_id: input.visit_id, p_version: input.version, p_action: input.action,
    p_reason: input.reason, p_doctor_id: input.doctor_id || null, p_date: input.date || null, p_time: input.time || null, p_confirmed: input.confirmed });
  const visit = (await getStore()).reception_visits?.find((v) => v.id === input.visit_id);
  const slots = ["arrive", "move", "reassign"].includes(input.action)
    ? await getAvailableSlots(input.action === "reassign" ? input.doctor_id || "" : visit?.doctor_id || "", input.action === "arrive" ? hospitalNow().slice(0, 10) : input.date || "") : [];
  return mutateStore((store) => applyQueueAction(store, input, user, slots));
}

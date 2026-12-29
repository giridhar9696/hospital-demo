export type QueueAction = "arrive" | "skip" | "resume" | "move" | "reassign" | "urgent" | "routine" | "cancel" | "start";
export interface QueueVisit {
  id: string; patient_id: string; patient_name: string; patient_code: string; doctor_id: string; doctor_name: string;
  appointment_id: string | null; reference: string | null; status: string; arrived_at: string | null;
  queue_version: number; queue_at: string | null; original_scheduled_at: string | null; queue_skipped: boolean; urgent: boolean; created_at: string;
}
export interface QueueEvent { id: number; visit_id: string; doctor_id: string; action: QueueAction | "complete"; created_at: string }
export interface QueueDay { visits: QueueVisit[]; events: QueueEvent[]; server_time: string }
export interface QueueInput {
  visit_id: string; version: number; action: QueueAction; reason: string; doctor_id?: string; date?: string; time?: string; confirmed: boolean;
}

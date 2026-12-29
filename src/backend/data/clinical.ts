import type { SessionUser } from "@/types";
import type { ClinicalCommand, Consultation, PatientSummary } from "@/types/clinical";
import { isDemoMode } from "./mode";
import { callDatabase } from "./database";
import { mutateStore } from "./store";
import { readClinicalContext, readPatientSummary, saveClinicalCommand } from "./clinical-rules";

export async function getConsultation(id: string, user: SessionUser): Promise<Consultation> {
  if (!isDemoMode()) return callDatabase("consultation_read", { p_visit_id: id });
  return mutateStore((store) => readClinicalContext(store, id, user));
}
export async function saveConsultation(id: string, input: ClinicalCommand, user: SessionUser) {
  if (!isDemoMode()) {
    if (input.action === "amend") return callDatabase("consultation_amend", { p_visit_id: id, p_request_id: input.request_id,
      p_body: input.amendment, p_reason: input.reason, p_patient_summary: input.patient_summary || null, p_follow_up: input.follow_up || null, p_approved: input.approved });
    return callDatabase("consultation_save", { p_visit_id: id, p_version: input.version, p_body: input.body,
      p_finalize: input.action === "finalize", p_request_id: input.request_id, p_approved: input.approved });
  }
  return mutateStore((store) => saveClinicalCommand(store, id, input, user));
}
export async function getPatientSummary(id: string, user: SessionUser): Promise<PatientSummary> {
  if (!isDemoMode()) return callDatabase("consultation_summary", { p_visit_id: id });
  return mutateStore((store) => readPatientSummary(store, id, user));
}

export const CLINICAL_FIELDS = ["history", "allergies", "symptoms", "findings", "assessment", "advice", "internal_notes", "patient_summary", "follow_up"] as const;
export type ClinicalBody = Record<(typeof CLINICAL_FIELDS)[number], string>;
export const emptyClinicalBody = (): ClinicalBody => ({ history: "", allergies: "", symptoms: "", findings: "", assessment: "", advice: "", internal_notes: "", patient_summary: "", follow_up: "" });
export interface PatientSummary {
  patient: { full_name: string; patient_code: string; date_of_birth: string | null; gender: string | null };
  doctor: { full_name: string; registration_number: string };
  visit_id: string; visit_date: string; patient_summary: string; follow_up: string; finalized_at: string;
  amendments?: { id: string; author_name: string; created_at: string; patient_summary: string | null; follow_up: string | null }[];
}
export interface ClinicalNote {
  id: string; visit_id: string; author_id: string; body: ClinicalBody; version: number; status: "draft" | "final";
  finalized_at: string | null; finalization_key: string | null; print_snapshot: PatientSummary | null; created_at: string; updated_at: string;
}
export interface ClinicalAmendment {
  id: string; note_id: string; author_id: string; author_name?: string; body: string; reason: string; request_key: string;
  patient_summary: string | null; follow_up: string | null; created_at: string;
}
export interface ClinicalCommand {
  action: "draft" | "finalize" | "amend"; version: number; request_id: string; approved: boolean;
  body?: ClinicalBody; amendment?: string; reason?: string; patient_summary?: string | null; follow_up?: string | null;
}
export interface Consultation {
  visit: { id: string; status: string; date: string; queue_version: number };
  patient: PatientSummary["patient"] & { id: string };
  doctor: PatientSummary["doctor"] & { id: string };
  note: ClinicalNote | null; amendments: ClinicalAmendment[];
  history: { id: string; visit_id: string; body: Partial<ClinicalBody>; finalized_at: string; author_name: string;
    amendments: { body: string; reason: string; created_at: string; author_name: string }[] }[];
}

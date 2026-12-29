import { getSessionUser } from "@/backend/auth/session";
import { getStore } from "@/backend/data/store";
import { PatientReportsManager } from "@/frontend/components/patient/reports-manager";

export const dynamic = "force-dynamic";

export default async function PatientReportsPage() {
  const user = await getSessionUser();
  const reports = (await getStore()).medical_reports.filter((r) => r.patient_id === user?.patient_id);

  return <PatientReportsManager initialReports={reports} />;
}

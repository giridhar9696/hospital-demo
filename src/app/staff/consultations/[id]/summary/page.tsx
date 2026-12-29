import { redirect } from "next/navigation";
import { getSessionUser, sessionHome } from "@/backend/auth/session";
import { PatientSummaryView } from "@/frontend/components/clinical/patient-summary";

export const dynamic = "force-dynamic";
export default async function SummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "doctor") redirect(sessionHome(user.role));
  const { id } = await params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(id)) redirect("/staff");
  return <main className="p-6 md:p-10 print:p-0"><PatientSummaryView visitId={id} /></main>;
}

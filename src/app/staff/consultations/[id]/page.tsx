import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser, sessionHome } from "@/backend/auth/session";
import { PortalShell } from "@/frontend/components/common/portal-shell";
import { ConsultationEditor } from "@/frontend/components/clinical/consultation-editor";

export const dynamic = "force-dynamic";
export default async function ConsultationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "doctor") redirect(sessionHome(user.role));
  const { id } = await params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(id)) redirect("/staff");
  return <PortalShell title="Doctor" user={user} navItems={[{ href: "/staff", label: "My queue", icon: "appointments" },{href:"/pharmacy",label:"Prescriptions",icon:"packages"},{href:"/inpatient",label:"Inpatient care",icon:"patients"},{href:"/laboratory",label:"Laboratory",icon:"reports"}]}><div className="mb-4 flex flex-wrap gap-4"><Link className="underline text-teal" href={`/pharmacy?visit=${id}`}>Review and sign prescription for this visit</Link><Link className="underline text-teal" href={`/laboratory?visit=${id}`}>Laboratory orders and verified results for this visit</Link></div><ConsultationEditor visitId={id} /></PortalShell>;
}

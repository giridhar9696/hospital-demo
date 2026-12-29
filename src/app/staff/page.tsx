import { redirect } from "next/navigation";
import { PortalShell } from "@/frontend/components/common/portal-shell";
import { QueueBoard } from "@/frontend/components/reception/queue-board";
import { hospitalNow } from "@/backend/data/queue-rules";
import { getSessionUser, sessionHome } from "@/backend/auth/session";

export const dynamic = "force-dynamic";

export default async function StaffHome() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "receptionist") redirect("/reception");
  if (user.role !== "doctor") redirect(sessionHome(user.role));
  return <PortalShell title="Doctor" user={user} navItems={[{ href: "/staff", label: "My queue", icon: "appointments" },{href:"/pharmacy",label:"Prescriptions",icon:"packages"},{href:"/inpatient",label:"Inpatient care",icon:"patients"},{href:"/laboratory",label:"Laboratory orders and results",icon:"reports"}]}>
    <QueueBoard doctors={[]} today={hospitalNow().slice(0, 10)} doctorMode />
  </PortalShell>;
}

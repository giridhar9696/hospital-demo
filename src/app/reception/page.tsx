import { redirect } from "next/navigation";
import { getSessionUser, sessionHome } from "@/backend/auth/session";
import { getDoctors } from "@/backend/data/store";
import { isAdminRole, isReceptionRole } from "@/lib/utils";
import { PortalShell, type NavItem } from "@/frontend/components/common/portal-shell";
import { ReceptionDesk } from "@/frontend/components/reception/reception-desk";

export const dynamic = "force-dynamic";

export default async function ReceptionPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isReceptionRole(user.role)) redirect(sessionHome(user.role));
  const navItems: NavItem[] = [{ href: "/reception", label: "Reception", icon: "patients" }];
  navItems.push({ href: "/reception/queue", label: "Arrivals and queue", icon: "appointments" });
  navItems.push({ href: "/reception/billing", label: "Billing", icon: "payments" });
  navItems.push({ href: "/inpatient", label: "Admissions and beds", icon: "patients" });
  if (isAdminRole(user.role)) navItems.push({ href: "/admin/dashboard", label: "Administration", icon: "dashboard" });
  const doctors = (await getDoctors()).map(({ id, full_name, department_name }) => ({ id, full_name, department_name }));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return <PortalShell title="Reception" user={user} navItems={navItems}>
    <ReceptionDesk doctors={doctors} today={today} />
  </PortalShell>;
}

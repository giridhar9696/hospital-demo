import { redirect } from "next/navigation";
import { getSessionUser, sessionHome } from "@/backend/auth/session";
import { isReceptionRole, isAdminRole } from "@/lib/utils";
import { PortalShell } from "@/frontend/components/common/portal-shell";
import { BillingDesk } from "@/frontend/components/reception/billing-desk";
export const dynamic = "force-dynamic";
export default async function BillingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isReceptionRole(user.role)) redirect(sessionHome(user.role));
  return <PortalShell title="Collections and reconciliation" user={user} navItems={[
    {href:"/reception",label:"Reception",icon:"patients"}, {href:"/reception/queue",label:"Arrivals and queue",icon:"appointments"},
    {href:"/reception/billing",label:"Billing",icon:"payments"}]}><h1 className="mb-5 text-3xl font-semibold text-navy">Collections and reconciliation</h1><BillingDesk admin={isAdminRole(user.role)} /></PortalShell>;
}

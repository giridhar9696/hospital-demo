import { redirect } from "next/navigation";
import { getSessionUser, sessionHome } from "@/backend/auth/session";
import { isAdminRole, isReceptionRole } from "@/lib/utils";
import { getDoctors } from "@/backend/data/store";
import { hospitalNow } from "@/backend/data/queue-rules";
import { PortalShell, type NavItem } from "@/frontend/components/common/portal-shell";
import { QueueBoard } from "@/frontend/components/reception/queue-board";

export const dynamic = "force-dynamic";
export default async function QueuePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isReceptionRole(user.role)) redirect(sessionHome(user.role));
  const nav: NavItem[] = [{ href: "/reception", label: "Reception", icon: "patients" }, { href: "/reception/queue", label: "Arrivals and queue", icon: "appointments" }];
  if (isAdminRole(user.role)) nav.push({ href: "/admin/dashboard", label: "Administration", icon: "dashboard" });
  nav.push({ href: "/reception/billing", label: "Billing", icon: "payments" });
  return <PortalShell title="Reception" user={user} navItems={nav}><QueueBoard doctors={(await getDoctors()).map(({ id, full_name }) => ({ id, full_name }))} today={hospitalNow().slice(0, 10)} /></PortalShell>;
}

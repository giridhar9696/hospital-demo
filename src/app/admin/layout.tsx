import { redirect } from "next/navigation";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";
import { PortalShell, type NavItem } from "@/frontend/components/common/portal-shell";

export const dynamic = "force-dynamic";

const ADMIN_NAV: NavItem[] = [
  {href:"/pharmacy",label:"Medicine catalogue",icon:"packages"},
  {href:"/inpatient",label:"Admissions and inpatient",icon:"patients"},
  {href:"/laboratory",label:"Laboratory catalogue",icon:"reports"},
  { href: "/admin/dashboard", label: "Overview", icon: "dashboard" },
  { href: "/reception", label: "Reception", icon: "patients" },
  { href: "/reception/billing", label: "Collections and reconciliation", icon: "payments" },
  { href: "/reception/queue", label: "Arrivals and queue", icon: "appointments" },
  { href: "/admin/appointments", label: "Appointments", icon: "appointments" },
  { href: "/admin/doctors", label: "Doctors", icon: "doctors" },
  { href: "/admin/departments", label: "Departments", icon: "departments" },
  { href: "/admin/patients", label: "Patients", icon: "patients" },
  { href: "/admin/reports", label: "Medical Reports", icon: "reports" },
  { href: "/admin/packages", label: "Health Packages", icon: "packages" },
  { href: "/admin/payments", label: "Payments", icon: "payments" },
  { href: "/admin/feedback", label: "Feedback", icon: "feedback" },
  { href: "/admin/content", label: "Website CMS", icon: "content" },
  { href: "/admin/settings", label: "Settings & Logs", icon: "shield" },
  { href: "/admin/profile", label: "Admin Profile", icon: "profile" },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isAdminRole(user.role)) redirect("/patient/dashboard");

  return (
    <PortalShell title="Admin" user={user} navItems={ADMIN_NAV}>
      {children}
    </PortalShell>
  );
}

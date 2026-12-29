import { redirect } from "next/navigation";
import { getSessionUser, sessionHome } from "@/backend/auth/session";
import { PortalShell, type NavItem } from "@/frontend/components/common/portal-shell";

export const dynamic = "force-dynamic";

const PATIENT_NAV: NavItem[] = [
  { href: "/patient/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/patient/appointments", label: "My Appointments", icon: "appointments" },
  { href: "/patient/reports", label: "Medical Reports", icon: "reports" },
  { href: "/patient/payments", label: "Payment History", icon: "payments" },
  { href: "/patient/packages", label: "Health Packages", icon: "packages" },
  { href: "/patient/feedback", label: "My Feedback", icon: "feedback" },
  { href: "/patient/profile", label: "My Profile", icon: "profile" },
  { href: "/patient/settings", label: "Account Settings", icon: "settings" },
];

export default async function PatientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "patient") redirect(sessionHome(user.role));

  return (
    <PortalShell title="Patient" user={user} navItems={PATIENT_NAV}>
      {children}
    </PortalShell>
  );
}

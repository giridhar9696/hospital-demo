import { getDepartments, getSettings } from "@/backend/data/store";
import { getSessionUser } from "@/backend/auth/session";
import { PublicNavbar } from "@/frontend/components/navigation/public-navbar";
import { PublicFooter } from "@/frontend/components/navigation/public-footer";
import { CinematicScrollProvider } from "@/frontend/components/common/cinematic-scroll";
import { SplashLoader } from "@/frontend/components/common/splash-loader";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, departments, user] = await Promise.all([
    Promise.resolve(getSettings()),
    Promise.resolve(getDepartments()),
    getSessionUser(),
  ]);

  return (
    <CinematicScrollProvider>
      <SplashLoader />
      <div className="min-h-screen flex flex-col bg-canvas">
        <PublicNavbar settings={settings} departments={departments} user={user} />
        <main className="flex-1 pt-[72px]">{children}</main>
        <PublicFooter settings={settings} departments={departments} />
      </div>
    </CinematicScrollProvider>
  );
}

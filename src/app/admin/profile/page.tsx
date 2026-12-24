import { getSessionUser } from "@/backend/auth/session";

export default async function AdminProfilePage() {
  const user = await getSessionUser();
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Admin Profile</h1>
        <p className="text-[14.5px] text-ink-muted">Role permissions and session details.</p>
      </div>
      <div className="bg-white border border-hairline rounded-[4px] divide-y divide-hairline">
        <div className="p-6"><p className="text-[12px] text-ink-muted">Name</p><p className="font-medium text-navy mt-1">{user?.full_name}</p></div>
        <div className="p-6"><p className="text-[12px] text-ink-muted">Email</p><p className="font-medium text-navy mt-1">{user?.email}</p></div>
        <div className="p-6"><p className="text-[12px] text-ink-muted">Assigned Role</p><p className="font-medium text-navy capitalize mt-1">{user?.role.replace(/_/g, " ")}</p></div>
      </div>
    </div>
  );
}

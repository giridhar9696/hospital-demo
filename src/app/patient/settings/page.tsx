import { getSessionUser } from "@/backend/auth/session";

export default async function PatientSettingsPage() {
  const user = await getSessionUser();
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Account Settings</h1>
        <p className="text-[14.5px] text-ink-muted">Communication preferences and account security.</p>
      </div>
      <div className="bg-white border border-hairline rounded-[4px] divide-y divide-hairline">
        <div className="p-6">
          <p className="font-medium text-navy text-[15px]">Account email</p>
          <p className="text-[14px] text-ink-muted mt-1">{user?.email}</p>
        </div>
        <div className="p-6">
          <p className="font-medium text-navy text-[15px]">Authentication mode</p>
          <p className="text-[14px] text-ink-muted mt-1">
            {user?.mode === "supabase"
              ? "Protected by Supabase Auth."
              : "Signed HMAC-SHA256 HttpOnly session cookie. Connect Supabase env vars to enable email-based password recovery."}
          </p>
        </div>
        <div className="p-6">
          <p className="font-medium text-navy text-[15px]">Record privacy</p>
          <p className="text-[14px] text-ink-muted mt-1">
            Your medical reports and payment history are restricted strictly to your authenticated patient ID.
          </p>
        </div>
      </div>
    </div>
  );
}

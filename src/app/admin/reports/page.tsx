import { getStore } from "@/backend/data/store";
import { ReportsManager } from "@/frontend/components/admin/reports-manager";

export default async function AdminReportsPage() {
  const store = await getStore();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Medical Report Management</h1>
        <p className="text-[14.5px] text-ink-muted">Assign diagnostic reports to specific patient accounts (stored in private Supabase bucket in production).</p>
      </div>
      <ReportsManager reports={store.medical_reports} patients={store.patients} />
    </div>
  );
}

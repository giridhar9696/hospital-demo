import { getStore } from "@/backend/data/store";
import { AppointmentsTable } from "@/frontend/components/admin/appointments-table";

export const dynamic = "force-dynamic";

export default function AdminAppointmentsPage() {
  const appointments = getStore().appointments;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Appointment Management</h1>
        <p className="text-[14.5px] text-ink-muted">Confirm, reject, complete, or mark no-shows with automatic audit logging.</p>
      </div>
      <AppointmentsTable initial={appointments} />
    </div>
  );
}

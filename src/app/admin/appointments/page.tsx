import { getStore } from "@/backend/data/store";
import { AppointmentsTable } from "@/frontend/components/admin/appointments-table";
import { isDemoMode } from "@/backend/data/mode";

export const dynamic = "force-dynamic";

export default async function AdminAppointmentsPage() {
  const appointments = (await getStore()).appointments;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Appointment Management</h1>
        <p className="text-[14.5px] text-ink-muted">Review appointments and cancel bookings with an audit history.</p>
      </div>
      <AppointmentsTable initial={appointments} allowDemoStatusChanges={isDemoMode()} />
    </div>
  );
}

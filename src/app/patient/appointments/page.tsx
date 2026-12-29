import Link from "next/link";
import { getSessionUser } from "@/backend/auth/session";
import { getStore } from "@/backend/data/store";
import { formatDate, formatINR, formatTime12h } from "@/lib/utils";
import { StatusBadge } from "@/frontend/components/common/status-badge";
import { CancelAppointmentButton } from "@/frontend/components/patient/cancel-appointment-button";
import { buttonVariants } from "@/frontend/components/common/button";

export default async function PatientAppointmentsPage() {
  const user = await getSessionUser();
  const appointments = (await getStore()).appointments.filter((a) => a.patient_id === user?.patient_id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-light text-navy">My Appointments</h1>
          <p className="text-[14.5px] text-ink-muted">Track upcoming visits, past consultations, and cancellations.</p>
        </div>
        <Link href="/book-appointment" className={buttonVariants({ variant: "primary" })}>
          Book new slot
        </Link>
      </div>

      <div className="bg-white border border-hairline rounded-[4px] overflow-x-auto">
        <table className="w-full text-left text-[14px]">
          <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
            <tr>
              <th className="py-3.5 px-4 font-medium">Reference</th>
              <th className="py-3.5 px-4 font-medium">Doctor / Dept</th>
              <th className="py-3.5 px-4 font-medium">Schedule</th>
              <th className="py-3.5 px-4 font-medium">Fee</th>
              <th className="py-3.5 px-4 font-medium">Payment</th>
              <th className="py-3.5 px-4 font-medium">Status</th>
              <th className="py-3.5 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {appointments.map((apt) => (
              <tr key={apt.id} className="hover:bg-canvas/50">
                <td className="py-4 px-4 font-medium text-navy whitespace-nowrap">{apt.reference}</td>
                <td className="py-4 px-4">
                  <p className="font-medium text-ink-strong">{apt.doctor_name}</p>
                  <p className="text-[12.5px] text-ink-muted">{apt.department_name}</p>
                </td>
                <td className="py-4 px-4 whitespace-nowrap">
                  <p>{formatDate(apt.appointment_date)}</p>
                  <p className="text-[12.5px] text-ink-muted">{formatTime12h(apt.slot_time)}</p>
                </td>
                <td className="py-4 px-4 tabular-nums">{formatINR(apt.consultation_fee)}</td>
                <td className="py-4 px-4"><StatusBadge status={apt.payment_status} /></td>
                <td className="py-4 px-4"><StatusBadge status={apt.status} /></td>
                <td className="py-4 px-4 text-right whitespace-nowrap space-x-2">
                  <Link href={`/patient/appointments/${apt.id}`} className="text-[13px] font-medium text-teal hover:underline">
                    View
                  </Link>
                  {["pending", "confirmed"].includes(apt.status) && (
                    <CancelAppointmentButton id={apt.id} />
                  )}
                </td>
              </tr>
            ))}
            {appointments.length === 0 && (
              <tr>
                <td colSpan={7} className="py-12 text-center text-ink-muted">No appointments yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSessionUser } from "@/backend/auth/session";
import { getStore } from "@/backend/data/store";
import { formatDate, formatINR, formatTime12h } from "@/lib/utils";
import { StatusBadge } from "@/frontend/components/common/status-badge";
import { CancelAppointmentButton } from "@/frontend/components/patient/cancel-appointment-button";
import { onlinePaymentsEnabled } from "@/backend/payments/ledger";
import { AppointmentPayment } from "@/frontend/components/patient/appointment-payment";

export default async function PatientAppointmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getSessionUser();
  const apt = (await getStore()).appointments.find((a) => a.id === id && a.patient_id === user?.patient_id);
  if (!apt) notFound();

  return (
    <div className="space-y-6 max-w-3xl">
      <Link href="/patient/appointments" className="inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy">
        <ArrowLeft className="w-4 h-4" /> Back to appointments
      </Link>
      <div className="bg-white border border-hairline rounded-[4px] p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <p className="text-[12px] uppercase tracking-[0.1em] text-teal font-medium">Reference {apt.reference}</p>
            <h1 className="font-display text-[26px] font-light text-navy mt-1">{apt.doctor_name}</h1>
            <p className="text-[14.5px] text-ink-muted">{apt.department_name}</p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={apt.status} />
            <StatusBadge status={apt.payment_status} />
          </div>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14.5px]">
          <div><dt className="text-ink-muted text-[12.5px]">Date</dt><dd className="font-medium text-navy">{formatDate(apt.appointment_date)}</dd></div>
          <div><dt className="text-ink-muted text-[12.5px]">Time slot</dt><dd className="font-medium text-navy">{formatTime12h(apt.slot_time)}</dd></div>
          <div><dt className="text-ink-muted text-[12.5px]">Consultation fee</dt><dd className="font-medium text-navy tabular-nums">{formatINR(apt.consultation_fee)}</dd></div>
          <div><dt className="text-ink-muted text-[12.5px]">Payment method</dt><dd className="font-medium text-navy capitalize">{apt.payment_method.replace(/_/g, " ")}</dd></div>
          {apt.reason && <div className="sm:col-span-2"><dt className="text-ink-muted text-[12.5px]">Reason for visit</dt><dd className="text-ink">{apt.reason}</dd></div>}
        </dl>
        {onlinePaymentsEnabled() && apt.payment_status !== "paid" && ["confirmed","pending"].includes(apt.status) && <AppointmentPayment appointmentId={apt.id}/>}
        <div className="pt-4 border-t border-hairline">
          <h2 className="text-[13px] font-medium uppercase tracking-[0.08em] text-ink-muted mb-3">Status history</h2>
          <ul className="space-y-2 text-[13.5px]">
            {apt.status_history.map((h, i) => (
              <li key={i} className="flex items-center justify-between text-ink">
                <span className="capitalize font-medium">{h.status} {h.note ? `— ${h.note}` : ""}</span>
                <span className="text-ink-muted">{formatDate(h.timestamp)}</span>
              </li>
            ))}
          </ul>
        </div>
        {["pending", "confirmed"].includes(apt.status) && (
          <div className="pt-4 border-t border-hairline flex justify-end">
            <CancelAppointmentButton id={apt.id} />
          </div>
        )}
      </div>
    </div>
  );
}

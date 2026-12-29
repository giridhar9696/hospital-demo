import Link from "next/link";
import { ArrowRight, CalendarPlus, FileText, CreditCard } from "lucide-react";
import { getSessionUser } from "@/backend/auth/session";
import { getStore } from "@/backend/data/store";
import { formatDate, formatINR, formatTime12h } from "@/lib/utils";
import { StatusBadge } from "@/frontend/components/common/status-badge";
import { buttonVariants } from "@/frontend/components/common/button";

export default async function PatientDashboardPage() {
  const user = await getSessionUser();
  const store = await getStore();
  const patientId = user?.patient_id;

  const appointments = store.appointments.filter((a) => a.patient_id === patientId);
  const upcoming = appointments.find((a) => ["confirmed", "pending"].includes(a.status));
  const reports = store.medical_reports.filter((r) => r.patient_id === patientId);
  const payments = store.payments.filter((p) => p.patient_id === patientId);

  const completedCount = appointments.filter((a) => a.status === "completed").length;
  const pendingCount = appointments.filter((a) => a.status === "pending").length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12.5px] uppercase tracking-[0.12em] text-teal font-medium mb-1">
            Patient portal
          </p>
          <h1 className="font-display text-[30px] font-light text-navy tracking-[-0.02em]">
            Welcome back, {user?.full_name.split(" ")[0]}
          </h1>
        </div>
        <Link href="/book-appointment" className={buttonVariants({ variant: "primary" })}>
          <CalendarPlus className="w-4 h-4" /> Book appointment
        </Link>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total appointments", value: appointments.length },
          { label: "Completed visits", value: completedCount },
          { label: "Pending approval", value: pendingCount },
          { label: "Available reports", value: reports.length },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-hairline rounded-[4px] p-5">
            <p className="text-[12.5px] text-ink-muted mb-1">{kpi.label}</p>
            <p className="font-display text-[30px] font-light text-navy tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Upcoming visit */}
      <div className="bg-white border border-hairline rounded-[4px] p-6 md:p-8">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="font-display text-[19px] font-medium text-navy">Upcoming appointment</h2>
          <Link href="/patient/appointments" className="text-[13.5px] font-medium text-teal hover:underline">
            All appointments →
          </Link>
        </div>
        {upcoming ? (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-t border-hairline pt-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="font-medium text-navy text-[16px]">{upcoming.doctor_name}</span>
                <StatusBadge status={upcoming.status} />
              </div>
              <p className="text-[14px] text-ink-muted">
                {upcoming.department_name} · Ref {upcoming.reference}
              </p>
              <p className="text-[14.5px] text-ink-strong pt-1">
                {formatDate(upcoming.appointment_date)} at {formatTime12h(upcoming.slot_time)}
              </p>
            </div>
            <Link
              href={`/patient/appointments/${upcoming.id}`}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              View details <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <p className="text-[14.5px] text-ink-muted border-t border-hairline pt-5">
            No upcoming visits scheduled. Use Book appointment to reserve a slot.
          </p>
        )}
      </div>

      {/* Recent reports + payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-hairline rounded-[4px] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-[17px] font-medium text-navy flex items-center gap-2">
              <FileText className="w-4 h-4 text-teal" /> Recent reports
            </h2>
            <Link href="/patient/reports" className="text-[13px] text-teal font-medium">View all</Link>
          </div>
          <div className="divide-y divide-hairline">
            {reports.slice(0, 3).map((r) => (
              <Link key={r.id} href={`/patient/reports/${r.id}`} className="py-3.5 flex items-center justify-between gap-3 hover:bg-canvas -mx-2 px-2 rounded-[3px]">
                <div>
                  <p className="text-[14px] font-medium text-navy">{r.title}</p>
                  <p className="text-[12.5px] text-ink-muted">{r.category} · {formatDate(r.report_date)}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-ink-muted shrink-0" />
              </Link>
            ))}
            {reports.length === 0 && <p className="text-[14px] text-ink-muted py-4">No reports assigned yet.</p>}
          </div>
        </div>

        <div className="bg-white border border-hairline rounded-[4px] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-[17px] font-medium text-navy flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-teal" /> Recent payments
            </h2>
            <Link href="/patient/payments" className="text-[13px] text-teal font-medium">View all</Link>
          </div>
          <div className="divide-y divide-hairline">
            {payments.slice(0, 3).map((p) => (
              <div key={p.id} className="py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[14px] font-medium text-navy">{p.description}</p>
                  <p className="text-[12.5px] text-ink-muted">{p.transaction_ref} · {formatDate(p.created_at)}</p>
                </div>
                <span className="font-medium text-navy tabular-nums">{formatINR(p.amount)}</span>
              </div>
            ))}
            {payments.length === 0 && <p className="text-[14px] text-ink-muted py-4">No payments recorded yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

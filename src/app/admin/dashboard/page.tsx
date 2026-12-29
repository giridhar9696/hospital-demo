import Link from "next/link";
import { getStore } from "@/backend/data/store";
import { formatDate, formatINR, formatTime12h } from "@/lib/utils";
import { StatusBadge } from "@/frontend/components/common/status-badge";
import { AdminCharts } from "@/frontend/components/admin/admin-charts";
import { getSessionUser } from "@/backend/auth/session";
import { redirect } from "next/navigation";
import { getBilling } from "@/backend/data/billing";
import { billingOverview } from "@/backend/data/billing-rules";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const store = await getStore();
  const user=await getSessionUser();if(!user)redirect('/login');
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
  const financial=billingOverview(await getBilling(user),today);
  const totalRevenue=financial.net_paise/100;

  const pendingApts = store.appointments.filter((a) => a.status === "pending").length;
  const completedApts = store.appointments.filter((a) => a.status === "completed").length;
  const cancelledApts = store.appointments.filter((a) => a.status === "cancelled").length;

  // Department distribution calculated strictly from live store records
  const deptCounts = new Map<string, number>();
  store.appointments.forEach((a) => {
    deptCounts.set(a.department_name, (deptCounts.get(a.department_name) || 0) + 1);
  });
  const deptData = Array.from(deptCounts.entries())
    .map(([name, appointments]) => ({ name, appointments }))
    .sort((a, b) => b.appointments - a.appointments)
    .slice(0, 6);

  // Monthly aggregation from store records
  const trendData = financial.months.map(({key,month,net_paise}) => ({
    month,
    appointments: store.appointments.filter((a) => a.appointment_date.startsWith(key)).length,
    revenue: net_paise/100,
  }));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[12.5px] uppercase tracking-[0.12em] text-teal font-medium mb-1">
          Hospital administration
        </p>
        <h1 className="font-display text-[30px] font-light text-navy tracking-[-0.02em]">
          Operations overview
        </h1>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total patients", value: store.patients.length },
          { label: "Active doctors", value: store.doctors.filter((d) => d.is_active).length },
          { label: "Pending appointments", value: pendingApts },
          { label: "Net OP collections", value: formatINR(totalRevenue) },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-hairline rounded-[4px] p-5">
            <p className="text-[12.5px] text-ink-muted mb-1">{kpi.label}</p>
            <p className="font-display text-[30px] font-light text-navy tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white border border-hairline rounded-[4px] px-5 py-4 flex items-center justify-between text-[14px]">
          <span className="text-ink-muted">Departments</span>
          <span className="font-medium text-navy">{store.departments.filter((d) => d.is_published).length}</span>
        </div>
        <div className="bg-white border border-hairline rounded-[4px] px-5 py-4 flex items-center justify-between text-[14px]">
          <span className="text-ink-muted">Completed</span>
          <span className="font-medium text-navy">{completedApts}</span>
        </div>
        <div className="bg-white border border-hairline rounded-[4px] px-5 py-4 flex items-center justify-between text-[14px]">
          <span className="text-ink-muted">Cancelled</span>
          <span className="font-medium text-navy">{cancelledApts}</span>
        </div>
      </div>

      <AdminCharts deptData={deptData} trendData={trendData} />

      {/* Recent appointments table */}
      <div className="bg-white border border-hairline rounded-[4px] overflow-hidden">
        <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
          <h2 className="font-display text-[17px] font-medium text-navy">Recent appointments</h2>
          <Link href="/admin/appointments" className="text-[13.5px] font-medium text-teal hover:underline">
            Manage all →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[14px]">
            <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
              <tr>
                <th className="py-3 px-4 font-medium">Reference</th>
                <th className="py-3 px-4 font-medium">Patient</th>
                <th className="py-3 px-4 font-medium">Doctor</th>
                <th className="py-3 px-4 font-medium">Schedule</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Payment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {store.appointments.slice(0, 6).map((apt) => (
                <tr key={apt.id}>
                  <td className="py-3.5 px-4 font-medium text-navy">{apt.reference}</td>
                  <td className="py-3.5 px-4">{apt.patient_name}</td>
                  <td className="py-3.5 px-4">{apt.doctor_name}</td>
                  <td className="py-3.5 px-4 whitespace-nowrap">{formatDate(apt.appointment_date)} · {formatTime12h(apt.slot_time)}</td>
                  <td className="py-3.5 px-4"><StatusBadge status={apt.status} /></td>
                  <td className="py-3.5 px-4"><StatusBadge status={apt.payment_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

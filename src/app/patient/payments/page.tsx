import { getSessionUser } from "@/backend/auth/session";
import { getStore } from "@/backend/data/store";
import { formatDate, formatINR } from "@/lib/utils";
import { StatusBadge } from "@/frontend/components/common/status-badge";
import { PrintButton } from "@/frontend/components/common/print-button";

export default async function PatientPaymentsPage() {
  const user = await getSessionUser();
  const payments = (await getStore()).payments.filter((p) => p.patient_id === user?.patient_id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-light text-navy">Payment History</h1>
          <p className="text-[14.5px] text-ink-muted">Booking payment status for consultations and preventive checkup packages. Ask reception for a consultation collection receipt or refund details.</p>
        </div>
        <PrintButton label="Print statement" />
      </div>

      <div className="bg-white border border-hairline rounded-[4px] overflow-x-auto">
        <table className="w-full text-left text-[14px]">
          <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
            <tr>
              <th className="py-3.5 px-4 font-medium">Transaction</th>
              <th className="py-3.5 px-4 font-medium">Reference</th>
              <th className="py-3.5 px-4 font-medium">Description</th>
              <th className="py-3.5 px-4 font-medium">Date</th>
              <th className="py-3.5 px-4 font-medium">Amount</th>
              <th className="py-3.5 px-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="py-4 px-4 font-medium text-navy whitespace-nowrap">{p.transaction_ref}</td>
                <td className="py-4 px-4 text-ink-muted whitespace-nowrap">{p.reference_code}</td>
                <td className="py-4 px-4">{p.description}</td>
                <td className="py-4 px-4 whitespace-nowrap">{formatDate(p.created_at)}</td>
                <td className="py-4 px-4 font-medium text-navy tabular-nums">{formatINR(p.amount)}</td>
                <td className="py-4 px-4"><StatusBadge status={p.status} /></td>
              </tr>
            ))}
            {payments.length === 0 && (
              <tr><td colSpan={6} className="py-12 text-center text-ink-muted">No payments yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

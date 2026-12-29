import { getStore } from "@/backend/data/store";
import Link from "next/link";
import { formatDate, formatINR } from "@/lib/utils";
import { StatusBadge } from "@/frontend/components/common/status-badge";

export default async function AdminPaymentsPage() {
  const payments = (await getStore()).payments;
  const paidTotal = payments.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-light text-navy">Booking payment status</h1>
          <p className="text-[14.5px] text-ink-muted">For consultation receipts, refunds and actual collections, open <Link href="/reception/billing" className="underline text-teal">Collections and reconciliation</Link>.</p>
        </div>
        <div className="bg-white border border-hairline rounded-[4px] px-5 py-3">
          <p className="text-[12px] text-ink-muted">Booked fees marked paid · excludes refund adjustments</p>
          <p className="font-display text-[24px] font-medium text-navy tabular-nums">{formatINR(paidTotal)}</p>
        </div>
      </div>

      <div className="bg-white border border-hairline rounded-[4px] overflow-x-auto">
        <table className="w-full text-left text-[13.5px]">
          <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
            <tr>
              <th className="py-3 px-4 font-medium">Transaction</th>
              <th className="py-3 px-4 font-medium">Patient</th>
              <th className="py-3 px-4 font-medium">Reference</th>
              <th className="py-3 px-4 font-medium">Gateway</th>
              <th className="py-3 px-4 font-medium">Amount</th>
              <th className="py-3 px-4 font-medium">Date</th>
              <th className="py-3 px-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="py-3.5 px-4 font-medium text-navy">{p.transaction_ref}</td>
                <td className="py-3.5 px-4">{p.patient_name}</td>
                <td className="py-3.5 px-4 text-ink-muted">{p.reference_code}</td>
                <td className="py-3.5 px-4 capitalize">{p.gateway.replace(/_/g, " ")}</td>
                <td className="py-3.5 px-4 font-medium tabular-nums">{formatINR(p.amount)}</td>
                <td className="py-3.5 px-4 text-ink-muted">{formatDate(p.created_at)}</td>
                <td className="py-3.5 px-4"><StatusBadge status={p.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

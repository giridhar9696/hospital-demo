import { getPackages, getStore } from "@/backend/data/store";
import { PackagesManager } from "@/frontend/components/admin/packages-manager";
import { formatDate, formatINR } from "@/lib/utils";
import { StatusBadge } from "@/frontend/components/common/status-badge";

export default async function AdminPackagesPage() {
  const packages = await getPackages(true);
  const bookings = (await getStore()).package_bookings;
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Health Package Management</h1>
        <p className="text-[14.5px] text-ink-muted">Manage preventive package visibility and review incoming bookings.</p>
      </div>
      <PackagesManager initial={packages} />
      <div className="bg-white border border-hairline rounded-[4px] overflow-hidden">
        <div className="px-6 py-4 border-b border-hairline">
          <h2 className="font-display text-[17px] font-medium text-navy">Recent Package Reservations</h2>
        </div>
        <div className="divide-y divide-hairline">
          {bookings.map((b) => (
            <div key={b.id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-[14px]">
              <div>
                <p className="font-medium text-navy">{b.package_name} · {b.booking_ref}</p>
                <p className="text-[12.5px] text-ink-muted">{b.patient_name} · Preferred {formatDate(b.preferred_date)}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-medium tabular-nums">{formatINR(b.amount)}</span>
                <StatusBadge status={b.status} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

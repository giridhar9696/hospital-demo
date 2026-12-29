import Link from "next/link";
import { getSessionUser } from "@/backend/auth/session";
import { getStore } from "@/backend/data/store";
import { formatDate, formatINR } from "@/lib/utils";
import { StatusBadge } from "@/frontend/components/common/status-badge";
import { buttonVariants } from "@/frontend/components/common/button";

export default async function PatientPackagesPage() {
  const user = await getSessionUser();
  const store = await getStore();
  const bookings = store.package_bookings.filter((b) => b.patient_id === user?.patient_id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-light text-navy">My Health Packages</h1>
          <p className="text-[14.5px] text-ink-muted">Booked preventive checkups and upcoming screenings.</p>
        </div>
        <Link href="/health-packages" className={buttonVariants({ variant: "primary" })}>
          Browse packages
        </Link>
      </div>

      <div className="bg-white border border-hairline rounded-[4px] divide-y divide-hairline">
        {bookings.map((b) => (
          <div key={b.id} className="p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[12px] text-teal font-medium">{b.booking_ref}</p>
              <h2 className="font-display text-[19px] font-medium text-navy">{b.package_name}</h2>
              <p className="text-[13.5px] text-ink-muted">Scheduled for {formatDate(b.preferred_date)}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-medium text-navy tabular-nums">{formatINR(b.amount)}</span>
              <StatusBadge status={b.status} />
            </div>
          </div>
        ))}
        {bookings.length === 0 && (
          <p className="p-10 text-center text-ink-muted">No health packages reserved yet.</p>
        )}
      </div>
    </div>
  );
}

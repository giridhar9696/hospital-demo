import { getStore } from "@/backend/data/store";
import { formatDate } from "@/lib/utils";
import { StatusBadge } from "@/frontend/components/common/status-badge";

export default async function AdminSettingsPage() {
  const store = await getStore();
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Settings, Enquiries & Audit Log</h1>
        <p className="text-[14.5px] text-ink-muted">Recent contact form messages and immutable administrative action history.</p>
      </div>

      <div className="bg-white border border-hairline rounded-[4px] overflow-hidden">
        <div className="px-6 py-4 border-b border-hairline">
          <h2 className="font-display text-[17px] font-medium text-navy">Website Contact Enquiries</h2>
        </div>
        <div className="divide-y divide-hairline">
          {store.contact_messages.map((m) => (
            <div key={m.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-medium text-navy">{m.name} — {m.subject}</p>
                <p className="text-[13.5px] text-ink mt-1">{m.message}</p>
                <p className="text-[12px] text-ink-muted mt-1">{m.email} · {m.phone} · {formatDate(m.created_at)}</p>
              </div>
              <StatusBadge status={m.status} />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-hairline rounded-[4px] overflow-hidden">
        <div className="px-6 py-4 border-b border-hairline">
          <h2 className="font-display text-[17px] font-medium text-navy">Administrative Audit Logs</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13.5px]">
            <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
              <tr>
                <th className="py-3 px-4 font-medium">Actor</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Entity</th>
                <th className="py-3 px-4 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {store.audit_logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-3 px-4 font-medium text-navy">{log.actor_name}</td>
                  <td className="py-3 px-4">{log.action}</td>
                  <td className="py-3 px-4 text-ink-muted">{log.entity_type} · {log.entity_ref}</td>
                  <td className="py-3 px-4 text-ink-muted whitespace-nowrap">{formatDate(log.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

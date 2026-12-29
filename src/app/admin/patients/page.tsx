import { getStore } from "@/backend/data/store";
import { formatDate } from "@/lib/utils";

export default async function AdminPatientsPage() {
  const patients = (await getStore()).patients;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Patient Directory</h1>
        <p className="text-[14.5px] text-ink-muted">Registered synthetic patient accounts for demonstration.</p>
      </div>
      <div className="bg-white border border-hairline rounded-[4px] overflow-x-auto">
        <table className="w-full text-left text-[13.5px]">
          <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
            <tr>
              <th className="py-3 px-4 font-medium">Patient ID</th>
              <th className="py-3 px-4 font-medium">Full Name</th>
              <th className="py-3 px-4 font-medium">Contact</th>
              <th className="py-3 px-4 font-medium">Blood Group</th>
              <th className="py-3 px-4 font-medium">Registered</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {patients.map((p) => (
              <tr key={p.id}>
                <td className="py-3.5 px-4 font-medium text-navy">{p.patient_code}</td>
                <td className="py-3.5 px-4 font-medium text-ink-strong">{p.full_name}</td>
                <td className="py-3.5 px-4">
                  <p>{p.email}</p>
                  <p className="text-[12px] text-ink-muted">{p.phone}</p>
                </td>
                <td className="py-3.5 px-4">{p.blood_group || "—"}</td>
                <td className="py-3.5 px-4 text-ink-muted">{formatDate(p.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import { getDepartments, getDoctors } from "@/backend/data/store";
import { DoctorsManager } from "@/frontend/components/admin/doctors-manager";

export default async function AdminDoctorsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Doctor Management</h1>
        <p className="text-[14.5px] text-ink-muted">Add physicians, update consultation availability, or deactivate listings.</p>
      </div>
      <DoctorsManager doctors={await getDoctors(true)} departments={await getDepartments(true)} />
    </div>
  );
}

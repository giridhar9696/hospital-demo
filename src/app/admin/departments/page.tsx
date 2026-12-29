import { getDepartments } from "@/backend/data/store";
import { DepartmentsManager } from "@/frontend/components/admin/departments-manager";

export default async function AdminDepartmentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Department Management</h1>
        <p className="text-[14.5px] text-ink-muted">Add new specialties or control public website visibility.</p>
      </div>
      <DepartmentsManager initial={await getDepartments(true)} />
    </div>
  );
}

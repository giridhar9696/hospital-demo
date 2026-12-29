import { getDepartments } from "@/backend/data/store";
import { DepartmentsPreview } from "@/frontend/components/homepage/departments-preview";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export const metadata = { title: "Medical Departments" };

export default async function DepartmentsPage() {
  const departments = await getDepartments();
  return (
    <div className="bg-canvas min-h-screen">
      <section className="bg-white border-b border-hairline py-16 md:py-20">
        <div className="nivara-container max-w-3xl">
          <InkBrushHeading tone="dark" size="page" className="mb-5">
            Clinical specialties organized around coordinated care.
          </InkBrushHeading>
          <p className="text-[16px] text-ink leading-[1.65]">
            Explore all {departments.length} departments across cardiac, neurological, surgical, family medicine, diagnostics, and 24/7 emergency care.
          </p>
        </div>
      </section>

      <section className="py-14 md:py-20">
        <div className="nivara-container">
          <DepartmentsPreview departments={departments} />
        </div>
      </section>
    </div>
  );
}

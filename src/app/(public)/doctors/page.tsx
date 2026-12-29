import { getDepartments, getDoctors } from "@/backend/data/store";
import { DoctorDirectory } from "@/frontend/components/doctors/doctor-directory";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export const metadata = { title: "Doctors Directory" };

export default async function DoctorsPage() {
  const doctors = await getDoctors();
  const departments = await getDepartments();
  return (
    <div className="bg-canvas min-h-screen">
      <section className="bg-white border-b border-hairline py-16 md:py-20">
        <div className="nivara-container max-w-3xl">
          <InkBrushHeading tone="dark" size="page" className="mb-5">
            Find the right specialist for your visit.
          </InkBrushHeading>
          <p className="text-[16px] text-ink leading-[1.65]">
            Search by name, department, or years of experience to connect with senior consultants across all specialties.
          </p>
        </div>
      </section>
      <section className="py-12 md:py-16">
        <div className="nivara-container">
          <DoctorDirectory doctors={doctors} departments={departments} />
        </div>
      </section>
    </div>
  );
}

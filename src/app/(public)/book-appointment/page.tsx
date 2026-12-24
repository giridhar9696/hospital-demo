import { getDepartments, getDoctors } from "@/backend/data/store";
import { getSessionUser } from "@/backend/auth/session";
import { BookingWizard } from "@/frontend/components/appointments/booking-wizard";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export const metadata = { title: "Book Appointment" };

export default async function BookAppointmentPage({
  searchParams,
}: {
  searchParams: Promise<{ department?: string; doctor?: string; date?: string; slot?: string }>;
}) {
  const params = await searchParams;
  const departments = getDepartments();
  const doctors = getDoctors();
  const user = await getSessionUser();

  return (
    <div className="bg-canvas min-h-screen py-12 md:py-20">
      <div className="nivara-container">
        <div className="max-w-2xl mb-10">
          <InkBrushHeading tone="dark" size="page" className="mb-3">
            Book an appointment.
          </InkBrushHeading>
          <p className="text-[15.5px] text-ink">
            Real-time slot conflict checks prevent double bookings. Complete online via Razorpay test mode or pay at the hospital desk.
          </p>
        </div>

        <BookingWizard
          departments={departments}
          doctors={doctors}
          user={user}
          initialDepartmentId={params.department}
          initialDoctorId={params.doctor}
          initialDate={params.date}
          initialSlot={params.slot}
        />
      </div>
    </div>
  );
}

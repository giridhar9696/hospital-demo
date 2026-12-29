import { getSessionUser } from "@/backend/auth/session";
import { getStore } from "@/backend/data/store";
import { FeedbackForm } from "@/frontend/components/patient/feedback-form";

export default async function PatientFeedbackPage() {
  const user = await getSessionUser();
  const store = await getStore();
  const appointments = store.appointments.filter(
    (a) => a.patient_id === user?.patient_id && a.status === "completed"
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">My Feedback</h1>
        <p className="text-[14.5px] text-ink-muted">
          Submit one review per completed consultation. Approved feedback can be published by hospital administrators.
        </p>
      </div>
      <FeedbackForm
        appointments={appointments.map((a) => ({
          id: a.id,
          reference: a.reference,
          doctor_name: a.doctor_name,
          department_name: a.department_name,
        }))}
      />
    </div>
  );
}

import { notFound } from "next/navigation";
import { getSessionUser } from "@/backend/auth/session";
import { getStore } from "@/backend/data/store";
import { ProfileForm } from "@/frontend/components/patient/profile-form";

export default async function PatientProfilePage() {
  const user = await getSessionUser();
  const patient = (await getStore()).patients.find((p) => p.id === user?.patient_id);

  if (!patient) notFound();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">My Profile</h1>
        <p className="text-[14.5px] text-ink-muted">Patient ID: {patient.patient_code} · Email: {patient.email}</p>
      </div>
      <ProfileForm patient={patient} />
    </div>
  );
}

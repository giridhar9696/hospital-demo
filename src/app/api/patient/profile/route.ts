import { isDemoMode } from "@/backend/data/mode";
import { updateRow } from "@/backend/data/database";
import { NextRequest, NextResponse } from "next/server";
import { profileUpdateSchema } from "@/backend/validations";
import { mutateStore } from "@/backend/data/store";
import { getSessionUser } from "@/backend/auth/session";

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !user.patient_id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  if (!isDemoMode()) {
    const patient = await updateRow("patients", user.patient_id, parsed.data);
    return patient ? NextResponse.json({patient}) : NextResponse.json({error:"Patient not found"},{status:404});
  }
  const patient = mutateStore((store) => {
    const p = store.patients.find((item) => item.id === user.patient_id);
    if (!p) return null;
    p.full_name = parsed.data.full_name;
    p.phone = parsed.data.phone;
    if (parsed.data.date_of_birth !== undefined) p.date_of_birth = parsed.data.date_of_birth;
    if (parsed.data.gender !== undefined) p.gender = parsed.data.gender;
    if (parsed.data.blood_group !== undefined) p.blood_group = parsed.data.blood_group;
    if (parsed.data.address !== undefined) p.address = parsed.data.address;
    if (parsed.data.emergency_contact_name !== undefined) p.emergency_contact_name = parsed.data.emergency_contact_name;
    if (parsed.data.emergency_contact_phone !== undefined) p.emergency_contact_phone = parsed.data.emergency_contact_phone;
    p.updated_at = new Date().toISOString();
    return p;
  });

  if (!patient) return NextResponse.json({ error: "Patient record not found" }, { status: 404 });
  return NextResponse.json({ patient });
}

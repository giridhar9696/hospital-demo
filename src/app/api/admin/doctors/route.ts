import { NextRequest, NextResponse } from "next/server";
import { doctorCreateSchema } from "@/backend/validations";
import { createDoctorRecord, getDoctors } from "@/backend/data/store";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({ doctors: await getDoctors(true) });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const parsed = doctorCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid doctor details" }, { status: 400 });
  }
  const doctor = await createDoctorRecord(
    {
      ...parsed.data,
      image_url: parsed.data.image_url || "/images/doctor-ananya.jpg",
      is_featured: parsed.data.is_featured ?? false,
      is_active: parsed.data.is_active ?? true,
    },
    user.full_name,
    user.role
  );
  return NextResponse.json({ doctor }, { status: 201 });
}

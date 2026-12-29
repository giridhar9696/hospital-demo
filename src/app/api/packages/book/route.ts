import { NextRequest, NextResponse } from "next/server";
import { createPackageBookingRecord } from "@/backend/data/store";
import { getSessionUser } from "@/backend/auth/session";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const user = await getSessionUser();
    const res = await createPackageBookingRecord({
      package_id: String(body.package_id || ""),
      preferred_date: String(body.preferred_date || ""),
      patient_id: user?.patient_id,
      patient_name: String(body.patient_name || user?.full_name || "Guest Patient"),
      patient_email: String(body.patient_email || user?.email || ""),
      patient_phone: String(body.patient_phone || ""),
    });
    if (res.error) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json(res, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to reserve health package." }, { status: 500 });
  }
}

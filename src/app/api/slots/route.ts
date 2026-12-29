import { NextRequest, NextResponse } from "next/server";
import { getAvailableSlots } from "@/backend/data/store";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const doctorId = searchParams.get("doctorId") || "";
  const date = searchParams.get("date") || "";

  if (!doctorId || !date) {
    return NextResponse.json({ error: "doctorId and date are required" }, { status: 400 });
  }

  const slots = await getAvailableSlots(doctorId, date);
  return NextResponse.json({ slots });
}

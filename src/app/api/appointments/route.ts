import { NextRequest, NextResponse } from "next/server";
import { appointmentSchema } from "@/backend/validations";
import { createAppointmentRecord, getStore } from "@/backend/data/store";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const store = getStore();
  if (isAdminRole(user.role)) {
    return NextResponse.json({ appointments: store.appointments });
  }
  const own = store.appointments.filter((a) => a.patient_id === user.patient_id);
  return NextResponse.json({ appointments: own });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = appointmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid booking details" }, { status: 400 });
    }
    const user = await getSessionUser();
    const res = createAppointmentRecord({
      ...parsed.data,
      patient_id: user?.patient_id,
      payment_status: parsed.data.payment_method === "pay_at_hospital" ? "pay_at_hospital" : "paid",
      razorpay_order_id: body.razorpay_order_id,
      razorpay_payment_id: body.razorpay_payment_id,
    });
    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 409 });
    }
    return NextResponse.json(res, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not complete booking." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { mutateStore, appendAuditLog } from "@/backend/data/store";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";
import type { AppointmentStatus } from "@/types";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const nextStatus = body.status as AppointmentStatus | undefined;

  const result = mutateStore((store) => {
    const apt = store.appointments.find((a) => a.id === id);
    if (!apt) return { error: "Appointment not found", code: 404 };

    const admin = isAdminRole(user.role);
    if (!admin && apt.patient_id !== user.patient_id) {
      return { error: "Forbidden", code: 403 };
    }
    if (!admin && nextStatus !== "cancelled") {
      return { error: "Patients may only cancel their appointments.", code: 403 };
    }

    if (nextStatus) {
      apt.status = nextStatus;
      apt.status_history.push({
        status: nextStatus,
        timestamp: new Date().toISOString(),
        note: body.note || `Updated by ${user.full_name}`,
      });
      if (nextStatus === "cancelled" && apt.payment_status === "paid") {
        apt.payment_status = "refunded";
        const pay = store.payments.find((p) => p.reference_id === apt.id);
        if (pay) {
          pay.status = "refunded";
          pay.refund_status = "processed";
        }
      }
      if (nextStatus === "completed" && apt.payment_status === "pay_at_hospital") {
        apt.payment_status = "paid";
        const pay = store.payments.find((p) => p.reference_id === apt.id);
        if (pay) {
          pay.status = "paid";
          pay.paid_at = new Date().toISOString();
        }
      }
    }

    if (admin && body.appointment_date) apt.appointment_date = body.appointment_date;
    if (admin && body.slot_time) apt.slot_time = body.slot_time;
    if (admin && typeof body.notes === "string") apt.notes = body.notes;
    apt.updated_at = new Date().toISOString();

    appendAuditLog(
      store,
      user.full_name,
      user.role,
      `Set appointment ${apt.reference} to ${apt.status}`,
      "appointments",
      apt.reference
    );
    return { appointment: apt };
  });

  if ("error" in result && result.error) {
    return NextResponse.json({ error: result.error }, { status: result.code || 400 });
  }
  return NextResponse.json(result);
}

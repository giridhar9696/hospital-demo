import { isDemoMode } from "@/backend/data/mode";
import { callDatabase } from "@/backend/data/database";
import { NextRequest, NextResponse } from "next/server";
import { mutateStore, appendAuditLog } from "@/backend/data/store";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";
import { receptionError } from "@/backend/auth/reception";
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

  if (!isDemoMode()) {
    if (nextStatus !== "cancelled") return NextResponse.json({error:"Use the staff visit workflow to change consultation status"},{status:400});
    try {
      const appointment=await callDatabase("cancel_appointment",{p_id:id});
      return NextResponse.json({appointment});
    } catch (error) { return receptionError(error); }
  }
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
    const visit = store.reception_visits?.find((v) => v.appointment_id === apt.id);
    if (visit && ((nextStatus && nextStatus !== "cancelled") || body.appointment_date || body.slot_time)) {
      return { error: "Use the queue workflow for this visit.", code: 409 };
    }
    if (nextStatus === "cancelled" && (visit?.status === "in_consultation" || visit?.status === "completed" || !["pending", "confirmed", "cancelled"].includes(apt.status))) {
      return { error: "Consultation has already started or ended.", code: 409 };
    }
    if (nextStatus === "cancelled" && apt.status === "cancelled") return { appointment: apt };

    if (nextStatus) {
      apt.status = nextStatus;
      apt.status_history.push({
        status: nextStatus,
        timestamp: new Date().toISOString(),
        note: body.note || `Updated by ${user.full_name}`,
      });
      if (nextStatus === "cancelled" && visit) {
        visit.status = "cancelled";
        visit.queue_version = (visit.queue_version || 0) + 1;
        (store.queue_events ??= []).push({ id: (store.queue_events?.at(-1)?.id || 0) + 1, visit_id: visit.id, doctor_id: visit.doctor_id, action: "cancel", created_at: new Date().toISOString() });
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

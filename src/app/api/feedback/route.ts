import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { feedbackSchema } from "@/backend/validations";
import { mutateStore, appendAuditLog } from "@/backend/data/store";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Please log in to submit feedback." }, { status: 401 });

  const body = await req.json();
  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid feedback" }, { status: 400 });
  }

  const res = mutateStore((store) => {
    if (parsed.data.appointment_id) {
      const dup = store.feedback.find(
        (f) => f.appointment_id === parsed.data.appointment_id && f.patient_id === user.patient_id
      );
      if (dup) {
        return { error: "Feedback has already been submitted for this appointment." };
      }
    }
    const parts = user.full_name.trim().split(" ");
    const displayName =
      parts.length > 1 ? `${parts[0][0]}. ${parts[parts.length - 1]}` : parts[0];
    const item = {
      id: `fb-${crypto.randomUUID().slice(0, 8)}`,
      patient_id: user.patient_id,
      appointment_id: parsed.data.appointment_id || undefined,
      display_name: displayName,
      department_name: parsed.data.department_name || "General Care",
      doctor_name: parsed.data.doctor_name,
      overall_rating: parsed.data.overall_rating,
      service_rating: parsed.data.service_rating,
      comment: parsed.data.comment,
      status: "pending" as const,
      is_verified_patient: Boolean(parsed.data.appointment_id),
      is_demo: true,
      created_at: new Date().toISOString(),
    };
    store.feedback.unshift(item);
    return { item };
  });

  if ("error" in res && res.error) {
    return NextResponse.json({ error: res.error }, { status: 409 });
  }
  return NextResponse.json(res, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id, status } = await req.json();
  const res = mutateStore((store) => {
    const item = store.feedback.find((f) => f.id === id);
    if (!item) return null;
    item.status = status;
    appendAuditLog(store, user.full_name, user.role, `Marked feedback ${status}`, "feedback", id);
    return item;
  });
  if (!res) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ item: res });
}

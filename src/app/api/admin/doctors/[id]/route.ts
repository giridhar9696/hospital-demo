import { isDemoMode } from "@/backend/data/mode";
import { updateRow } from "@/backend/data/database";
import { NextRequest, NextResponse } from "next/server";
import { mutateStore, appendAuditLog } from "@/backend/data/store";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const body = await req.json();

  if (!isDemoMode()) {
    const fields: Record<string, unknown> = {};
    if (typeof body.is_active === "boolean") fields.is_active=body.is_active;
    if (typeof body.is_featured === "boolean") fields.is_featured=body.is_featured;
    if (Number.isInteger(body.consultation_fee) && body.consultation_fee >= 0) fields.consultation_fee=body.consultation_fee;
    if (typeof body.availability_label === "string") fields.availability_label=body.availability_label;
    const doctor=await updateRow("doctors",id,fields);
    return doctor ? NextResponse.json({doctor}) : NextResponse.json({error:"Doctor not found"},{status:404});
  }
  const doctor = mutateStore((store) => {
    const doc = store.doctors.find((d) => d.id === id);
    if (!doc) return null;
    if (typeof body.is_active === "boolean") doc.is_active = body.is_active;
    if (typeof body.is_featured === "boolean") doc.is_featured = body.is_featured;
    if (typeof body.consultation_fee === "number") doc.consultation_fee = body.consultation_fee;
    if (body.availability_label) doc.availability_label = body.availability_label;
    doc.updated_at = new Date().toISOString();
    store.settings.stats.doctors = store.doctors.filter((d) => d.is_active).length;
    appendAuditLog(store, user.full_name, user.role, `Updated doctor ${doc.full_name}`, "doctors", doc.slug);
    return doc;
  });

  if (!doctor) return NextResponse.json({ error: "Doctor not found" }, { status: 404 });
  return NextResponse.json({ doctor });
}

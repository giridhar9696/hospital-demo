import { NextRequest, NextResponse } from "next/server";
import { addMedicalReportRecord, getStore } from "@/backend/data/store";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";
import type { ReportCategory } from "@/types";
import { isDemoMode } from "@/backend/data/mode";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!isDemoMode()) return NextResponse.json({ error: "Clinical reports are managed through the assigned doctor workflow." }, { status: 403 });
  const body = await req.json();
  const patient = (await getStore()).patients.find((p) => p.id === body.patient_id);
  if (!patient || !body.title || !body.category) {
    return NextResponse.json({ error: "Patient, title, and category are required." }, { status: 400 });
  }
  const report = await addMedicalReportRecord(
    {
      patient_id: patient.id,
      patient_name: patient.full_name,
      appointment_id: body.appointment_id || undefined,
      title: String(body.title),
      category: body.category as ReportCategory,
      doctor_name: String(body.doctor_name || "Nivarana Diagnostics"),
      report_date: String(body.report_date || new Date().toISOString().slice(0, 10)),
      summary: String(body.summary || "Illustrative diagnostic summary uploaded via admin console."),
      findings: [
        { parameter: "Overall Assessment", result: "Reviewed", unit: "—", reference: "Sample Record", flag: "normal" },
      ],
      is_demo_sample: true,
    },
    user.full_name,
    user.role
  );
  return NextResponse.json({ report }, { status: 201 });
}

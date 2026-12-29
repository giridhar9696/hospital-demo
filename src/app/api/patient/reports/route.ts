import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/backend/auth/session";
import { addMedicalReportRecord, getStore } from "@/backend/data/store";

const createReportSchema = z.object({
  title: z.string().trim().min(3, "Report title must be at least 3 characters").max(160),
  category: z.enum([
    "Blood Test",
    "X-ray",
    "MRI",
    "CT Scan",
    "Ultrasound",
    "General Diagnostic Report",
  ]),
  doctor_name: z.string().trim().min(2, "Doctor or lab name is required").max(120),
  report_date: z.string().trim().min(4, "Report date is required"),
  summary: z.string().trim().min(4, "Summary or clinical notes are required").max(1000),
});

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !user.patient_id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid report details" },
        { status: 400 }
      );
    }

    const patient = (await getStore()).patients.find((p) => p.id === user.patient_id);
    const report = await addMedicalReportRecord(
      {
        patient_id: user.patient_id,
        patient_name: patient?.full_name || user.full_name,
        title: parsed.data.title,
        category: parsed.data.category,
        doctor_name: parsed.data.doctor_name,
        report_date: parsed.data.report_date,
        summary: parsed.data.summary,
        findings: [
          {
            parameter: "Patient Uploaded Summary",
            result: parsed.data.summary,
            unit: "",
            reference: "Clinician / Lab record",
          },
        ],
        is_demo_sample: false,
      },
      user.full_name,
      user.role
    );

    return NextResponse.json({ report }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not add medical report." }, { status: 500 });
  }
}

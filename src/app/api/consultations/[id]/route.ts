import { NextRequest, NextResponse } from "next/server";
import { requireDoctor, clinicalFailure } from "@/backend/auth/clinical";
import { getConsultation, getPatientSummary, saveConsultation } from "@/backend/data/clinical";
import { ClinicalError, parseClinicalCommand } from "@/backend/data/clinical-rules";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ id: string }> };
function validId(id: string) { if (!/^[a-zA-Z0-9-]{1,80}$/.test(id)) throw new ClinicalError(400, "Invalid visit ID."); }
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const user = await requireDoctor(); const { id } = await params; validId(id);
    const result = req.nextUrl.searchParams.get("summary") === "true" ? { summary: await getPatientSummary(id, user) } : { consultation: await getConsultation(id, user) };
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return clinicalFailure(error); }
}
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const user = await requireDoctor(); const { id } = await params; validId(id);
    await saveConsultation(id, parseClinicalCommand(await req.json()), user);
    return NextResponse.json({ saved: true });
  } catch (error) { return clinicalFailure(error); }
}

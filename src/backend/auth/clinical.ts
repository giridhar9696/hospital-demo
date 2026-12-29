import { NextResponse } from "next/server";
import { getSessionUser } from "./session";
import { ClinicalError } from "@/backend/data/clinical-rules";
import { DatabaseOperationError } from "@/backend/data/database";

export async function requireDoctor() {
  const user = await getSessionUser();
  if (!user) throw new ClinicalError(401, "Sign in to access consultations.");
  if (user.role !== "doctor") throw new ClinicalError(403, "Assigned doctor access required.");
  return user;
}
export function clinicalFailure(error: unknown) {
  if (error instanceof ClinicalError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof SyntaxError) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  if (error instanceof DatabaseOperationError) {
    if (error.code === "42501") return NextResponse.json({ error: "Assigned doctor access required." }, { status: 403 });
    if (["23505", "P0001"].includes(error.code)) return NextResponse.json({ error: "The saved consultation changed or is not editable. Your text is retained. Load the saved version to compare before retrying." }, { status: 409 });
    if (["22023", "22P02"].includes(error.code)) return NextResponse.json({ error: "Check consultation fields and approve patient-facing text before finalizing." }, { status: 400 });
  }
  return NextResponse.json({ error: "Consultation records are unavailable. Your entered text is retained; retry when connected." }, { status: 503 });
}

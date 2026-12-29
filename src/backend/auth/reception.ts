import { NextResponse } from "next/server";
import { getSessionUser, isReceptionRole } from "./session";
import { DatabaseOperationError } from "@/backend/data/database";

class ReceptionAccessError extends Error {
  constructor(public readonly status:number, message:string) { super(message); }
}
export async function requireReception() {
  const user=await getSessionUser();
  if (!user) throw new ReceptionAccessError(401,"Sign in to access reception.");
  if (!isReceptionRole(user.role)) throw new ReceptionAccessError(403,"Reception access is required.");
  return user;
}
export function receptionError(error:unknown) {
  if (error instanceof ReceptionAccessError) return NextResponse.json({error:error.message},{status:error.status});
  if (error instanceof SyntaxError) return NextResponse.json({error:"Invalid request body."},{status:400});
  if (error instanceof DatabaseOperationError) {
    if (error.code==="42501") return NextResponse.json({error:"Reception access is required."},{status:403});
    if (["23505","P0001"].includes(error.code)) return NextResponse.json({error:"The patient, slot or booking changed. Refresh the list and try again."},{status:409});
    if (["22023","22P02","22007","22008","23514"].includes(error.code)) return NextResponse.json({error:"Check the patient and booking details. This save request may already have been used; refresh before starting a new request."},{status:400});
  }
  return NextResponse.json({error:"Reception records are unavailable. Your form has been kept; please try again."},{status:503});
}

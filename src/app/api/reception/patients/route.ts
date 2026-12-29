import { NextRequest, NextResponse } from "next/server";
import { requireReception, receptionError } from "@/backend/auth/reception";
import { searchReceptionPatients, registerReceptionPatient } from "@/backend/data/reception";
import { receptionRegistrationSchema } from "@/backend/validations/reception";

export async function GET(req:NextRequest) {
  try {
    await requireReception();
    const query=(req.nextUrl.searchParams.get("q") || "").trim();
    if (query.length<2 || query.length>100) return NextResponse.json({error:"Search with 2 to 100 characters."},{status:400});
    return NextResponse.json({patients:await searchReceptionPatients(query)});
  } catch(error) { return receptionError(error); }
}
export async function POST(req:NextRequest) {
  try {
    const user=await requireReception();
    const parsed=receptionRegistrationSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({error:parsed.error.issues[0]?.message || "Check the registration details."},{status:400});
    return NextResponse.json({patient:await registerReceptionPatient(parsed.data,user)},{status:201});
  } catch(error) { return receptionError(error); }
}

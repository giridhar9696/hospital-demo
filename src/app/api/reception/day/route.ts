import { NextRequest, NextResponse } from "next/server";
import { requireReception, receptionError } from "@/backend/auth/reception";
import { getReceptionDay } from "@/backend/data/reception";
import { receptionDaySchema } from "@/backend/validations/reception";

export async function GET(req:NextRequest) {
  try {
    await requireReception();
    const parsed=receptionDaySchema.safeParse({date:req.nextUrl.searchParams.get("date"),doctor_id:req.nextUrl.searchParams.get("doctor_id") || undefined});
    if (!parsed.success) return NextResponse.json({error:"Choose a valid date and doctor."},{status:400});
    return NextResponse.json({day:await getReceptionDay(parsed.data.date,parsed.data.doctor_id)});
  } catch(error) { return receptionError(error); }
}

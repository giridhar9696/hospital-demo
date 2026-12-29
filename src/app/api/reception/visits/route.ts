import { NextRequest, NextResponse } from "next/server";
import { requireReception, receptionError } from "@/backend/auth/reception";
import { bookReceptionWalkIn, openReceptionBooking } from "@/backend/data/reception";
import { receptionOnlineSchema, receptionWalkInSchema } from "@/backend/validations/reception";

export async function POST(req:NextRequest) {
  try {
    const user=await requireReception();
    const body=await req.json();
    if (body?.kind==="walk_in") {
      const parsed=receptionWalkInSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({error:parsed.error.issues[0]?.message || "Check the visit details."},{status:400});
      return NextResponse.json({visit:await bookReceptionWalkIn(parsed.data,user)},{status:201});
    }
    const parsed=receptionOnlineSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({error:parsed.error.issues[0]?.message || "Check the booking details."},{status:400});
    return NextResponse.json({visit:await openReceptionBooking(parsed.data,user)},{status:201});
  } catch(error) { return receptionError(error); }
}

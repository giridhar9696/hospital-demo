import { NextRequest, NextResponse } from "next/server";
import { contactSchema } from "@/backend/validations";
import { addContactMessage } from "@/backend/data/store";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const msg = await addContactMessage(parsed.data);
    return NextResponse.json({ message: msg }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to send message" }, { status: 500 });
  }
}

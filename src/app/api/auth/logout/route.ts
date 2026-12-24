import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/backend/auth/session";

export async function POST() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}

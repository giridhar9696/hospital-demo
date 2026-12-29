import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, isReceptionRole } from "@/backend/auth/session";
import { receptionError } from "@/backend/auth/reception";
import { changeQueue, getQueueDay } from "@/backend/data/queue";
import { QueueError } from "@/backend/data/queue-rules";
import { receptionDaySchema, receptionDate } from "@/backend/validations/reception";

export const dynamic = "force-dynamic";
const id = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
const actionSchema = z.object({ visit_id: id, version: z.number().int().min(0), action: z.enum(["arrive", "skip", "resume", "move", "reassign", "urgent", "routine", "cancel", "start"]),
  reason: z.string().trim().max(300), doctor_id: id.optional(), date: receptionDate.optional(), time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional(), confirmed: z.boolean() });
async function actor() {
  const user = await getSessionUser();
  if (!user) throw new QueueError(401, "Sign in to access the queue.");
  if (!isReceptionRole(user.role) && user.role !== "doctor") throw new QueueError(403, "Staff queue access required.");
  return user;
}
function failure(error: unknown) {
  if (error instanceof QueueError) return NextResponse.json({ error: error.message }, { status: error.status });
  return receptionError(error);
}
export async function GET(req: NextRequest) {
  try {
    const user = await actor();
    const parsed = receptionDaySchema.safeParse({ date: req.nextUrl.searchParams.get("date"), doctor_id: req.nextUrl.searchParams.get("doctor_id") || undefined });
    if (!parsed.success) throw new QueueError(400, "Choose a valid date and doctor.");
    return NextResponse.json({ queue: await getQueueDay(parsed.data.date, parsed.data.doctor_id, user) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}
export async function POST(req: NextRequest) {
  try {
    const user = await actor(); const parsed = actionSchema.safeParse(await req.json());
    if (!parsed.success) throw new QueueError(400, "Check the queue action details.");
    return NextResponse.json({ visit: await changeQueue(parsed.data, user) });
  } catch (error) { return failure(error); }
}

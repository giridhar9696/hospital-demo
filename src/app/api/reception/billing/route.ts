import { NextResponse } from "next/server";
import { requireReception, receptionError } from "@/backend/auth/reception";
import { BillingError, parseBillingCommand } from "@/backend/data/billing-rules";
import { getBilling, saveBilling, getGatewayStatus } from "@/backend/data/billing";
import { DatabaseOperationError } from "@/backend/data/database";
export async function GET() {
  try { const user=await requireReception(); const [charges,gateway_orders]=await Promise.all([getBilling(user),getGatewayStatus(user)]); return NextResponse.json({charges,gateway_orders}, {headers:{"Cache-Control":"no-store"}}); }
  catch(error) { return receptionError(error); }
}
export async function POST(request: Request) {
  try {
    const user = await requireReception();
    return NextResponse.json(await saveBilling(parseBillingCommand(await request.json()), user));
  } catch(error) {
    if (error instanceof BillingError) return NextResponse.json({error:error.message},{status:error.status});
    if (error instanceof DatabaseOperationError && ["23505","P0001"].includes(error.code)) return NextResponse.json({error:"Financial entry conflicts with the current balance, an existing reference or saved request. Refresh the ledger and check the original receipt before collecting again."},{status:409});
    return receptionError(error);
  }
}

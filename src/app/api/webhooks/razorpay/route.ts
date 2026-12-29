import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/backend/payments/razorpay";
import { onlinePaymentsEnabled,gatewayDatabase,paymentEntity } from "@/backend/payments/ledger";
export async function POST(request:Request) {
  if(!onlinePaymentsEnabled())return NextResponse.json({error:"Gateway posting is not activated."},{status:503});
  const raw=await request.text();
  if(!verifyRazorpayWebhookSignature(raw,request.headers.get("x-razorpay-signature")||""))return NextResponse.json({error:"Invalid webhook signature."},{status:401});
  try {
    const payload=JSON.parse(raw);
    if(!["payment.captured","payment.failed","payment.authorized"].includes(payload.event))return NextResponse.json({ignored:true});
    const entity=paymentEntity(payload.payload?.payment?.entity),eventId=request.headers.get("x-razorpay-event-id");
    if(!eventId||payload.event!==`payment.${entity.status}`)return NextResponse.json({error:"Missing event ID or inconsistent event state."},{status:400});
    await gatewayDatabase("billing_gateway_event",{p_event_id:`webhook:${eventId}`,p_entity:entity});
    return NextResponse.json({received:true});
  }catch{return NextResponse.json({error:"Gateway event not posted. Retry delivery after reconciliation."},{status:503});}
}

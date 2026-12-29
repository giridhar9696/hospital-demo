import { NextResponse } from "next/server";
import { getRazorpayClient,verifyRazorpaySignature } from "@/backend/payments/razorpay";
import { onlinePaymentsEnabled,gatewayDatabase,paymentEntity } from "@/backend/payments/ledger";
export async function POST(request:Request) {
  if(!onlinePaymentsEnabled())return NextResponse.json({error:"Online payment verification is not activated."},{status:503});
  try {
    const x=await request.json();
    if(typeof x.order_id!=="string"||typeof x.payment_id!=="string"||typeof x.signature!=="string"||!verifyRazorpaySignature(x.order_id,x.payment_id,x.signature))return NextResponse.json({error:"Invalid payment signature."},{status:400});
    const entity=paymentEntity(await getRazorpayClient()!.payments.fetch(x.payment_id));
    if(entity.order_id!==x.order_id)return NextResponse.json({error:"Payment order mismatch."},{status:400});
    const result=await gatewayDatabase<{status:string}>("billing_gateway_event",{p_event_id:`verify:${entity.id}:${entity.status}`,p_entity:entity});
    return NextResponse.json({verified:result.status==="received",status:result.status});
  }catch{return NextResponse.json({error:"Verification unresolved. Do not pay again until the ledger is checked."},{status:503});}
}

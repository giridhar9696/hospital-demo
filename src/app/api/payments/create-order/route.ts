import { NextResponse } from "next/server";
import { getSessionUser } from "@/backend/auth/session";
import { callDatabase } from "@/backend/data/database";
import { getRazorpayClient } from "@/backend/payments/razorpay";
import { onlinePaymentsEnabled, gatewayDatabase } from "@/backend/payments/ledger";
export async function POST(request:Request) {
  if(!onlinePaymentsEnabled())return NextResponse.json({error:"Online checkout is not activated. Pay at the hospital."},{status:503});
  try {
    if(!await getSessionUser())return NextResponse.json({error:"Sign in to pay for your booked appointment."},{status:401});
    const body=await request.json();
    if(typeof body.appointment_id!=="string"||!/^[0-9a-f-]{36}$/i.test(body.appointment_id))return NextResponse.json({error:"Appointment identifier required."},{status:400});
    const reservation=await callDatabase<{id:string;provider_order_id:string|null;amount_paise:number;currency:string;create:boolean;status:string}>("billing_reserve_order",{p_appointment_id:body.appointment_id});
    let orderId=reservation.provider_order_id;
    if(reservation.create){
      const order=await getRazorpayClient()!.orders.create({amount:reservation.amount_paise,currency:"INR",receipt:reservation.id});
      await gatewayDatabase("billing_bind_order",{p_reservation:reservation.id,p_order:order.id,p_amount:Number(order.amount),p_currency:order.currency});
      orderId=order.id;
    }
    if(!orderId)return NextResponse.json({error:"Order creation is unresolved. Staff must reconcile this reservation before another order is created.",reservation_id:reservation.id},{status:409});
    return NextResponse.json({order_id:orderId,amount:reservation.amount_paise,currency:reservation.currency,key_id:process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,mode:"razorpay"});
  }catch{return NextResponse.json({error:"Could not prepare payment. Refresh its status before retrying; do not create another booking."},{status:503});}
}

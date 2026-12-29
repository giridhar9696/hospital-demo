"use client";
import { useState } from "react";
type Success={razorpay_order_id:string;razorpay_payment_id:string;razorpay_signature:string};
type CheckoutOptions={key:string;amount:number;currency:string;name:string;order_id:string;handler:(response:Success)=>void;modal:{ondismiss:()=>void}};
declare global {interface Window {Razorpay?:new(options:CheckoutOptions)=>{open:()=>void}}}
let checkoutScript:Promise<void>|null=null;
function loadCheckout(){
  if(window.Razorpay)return Promise.resolve();
  if(!checkoutScript)checkoutScript=new Promise<void>((resolve,reject)=>{const script=document.createElement("script");script.src="https://checkout.razorpay.com/v1/checkout.js";script.onload=()=>resolve();script.onerror=()=>{checkoutScript=null;script.remove();reject(new Error("Payment window unavailable."));};document.head.appendChild(script);});
  return checkoutScript;
}
export function AppointmentPayment({appointmentId}:{appointmentId:string}){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
  async function start(){setBusy(true);setMessage("");try{
    await loadCheckout();const response=await fetch("/api/payments/create-order",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({appointment_id:appointmentId})});const order=await response.json();if(!response.ok)throw new Error(order.error);
    if(!window.Razorpay)throw new Error("Payment window unavailable.");
    new window.Razorpay({key:order.key_id,amount:order.amount,currency:order.currency,name:"Nivarana Hospital",order_id:order.order_id,
      modal:{ondismiss:()=>{setBusy(false);setMessage("Checkout closed. Check payment status before trying again or paying at the desk.");}},
      handler:async result=>{try{const verification=await fetch("/api/payments/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({order_id:order.order_id,payment_id:result.razorpay_payment_id,signature:result.razorpay_signature})});const data=await verification.json();if(!verification.ok)throw new Error(data.error);setMessage(data.verified?"Payment received. Refresh this appointment to see its updated status.":"Payment pending confirmation. Do not pay again until staff check the ledger.");}catch(e){setMessage(e instanceof Error?e.message:"Verification unresolved. Ask staff to check the ledger before paying again.");}finally{setBusy(false);}}
    }).open();
  }catch(e){setMessage(e instanceof Error?e.message:"Payment initialization unavailable.");setBusy(false);}}
  return <div className="space-y-2 no-print"><button disabled={busy} onClick={start} className="rounded bg-teal-800 px-4 py-2 text-white disabled:opacity-50">{busy?"Checking payment…":"Pay consultation fee online"}</button>{message&&<p role="status">{message}</p>}</div>;
}

"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { BillingCharge, BillingCommand } from "@/types/billing";
import { billingDay, billingTotals } from "@/backend/data/billing-rules";

const money = (n: number) => new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR"}).format(n/100);
const field = "rounded border border-slate-300 px-3 py-2 w-full";
export function BillingDesk({admin}: {admin:boolean}) {
  const [charges,setCharges]=useState<BillingCharge[]>([]), [selected,setSelected]=useState(""), [error,setError]=useState(""), [message,setMessage]=useState(""), [busy,setBusy]=useState(false);
  const [query,setQuery]=useState(""), [day,setDay]=useState(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(new Date()));
  const [action,setAction]=useState<BillingCommand["action"]>("collect"), [amount,setAmount]=useState(""), [method,setMethod]=useState<"cash"|"upi">("cash"), [reference,setReference]=useState(""), [reason,setReason]=useState(""), [original,setOriginal]=useState(""), [confirmed,setConfirmed]=useState(false);
  const [pending,setPending]=useState<BillingCommand|null>(null);
  const [orders,setOrders]=useState<{appointment_reference:string;order_id:string|null;reservation_id:string;amount_paise:number;status:string}[]>([]);
  const reload=useCallback(async()=>{ const response=await fetch("/api/reception/billing",{cache:"no-store"}); const data=await response.json(); if(!response.ok)throw new Error(data.error); setCharges(data.charges);setOrders(data.gateway_orders); },[]);
  useEffect(()=>{reload().catch(e=>setError(e.message));},[reload]);
  const charge=charges.find(c=>c.id===selected), totals=charge?billingTotals(charge):null, daily=billingDay(charges,day);
  async function submit() {
    if(!charge)return;
    const numeric=Number(amount);
    if(action!=="defer" && (!/^\d+(\.\d{1,2})?$/.test(amount)||!Number.isFinite(numeric))){setError("Enter rupees with at most two decimal places.");return;}
    const input=pending || {action,charge_id:charge.id,request_id:crypto.randomUUID(),amount_paise:Math.round(numeric*100),method,reference,reason,collection_id:original||null,confirmed};
    setPending(input);setBusy(true);setError("");setMessage("");
    try {const response=await fetch("/api/reception/billing",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(input)});const data=await response.json();
      if(!response.ok){if(response.status<500)setPending(null);throw new Error(data.error);}
      setPending(null);setConfirmed(false);setAmount("");setReference("");setReason("");setMessage(`Saved ${input.action}.`);await reload();
    }catch(e){setError(e instanceof Error?e.message:"Request unavailable. Retry the same request before recording another payment.");}finally{setBusy(false);}
  }
  return <div className="space-y-6 text-slate-800">
    <p>Amounts are recorded in INR. Confirm cash or UPI in the hospital account before recording. Clinical care can continue with an outstanding or deferred fee.</p>
    {error&&<p role="alert" className="rounded bg-red-50 p-3 text-red-800">{error}</p>}{message&&<p role="status">{message}</p>}
    <section className="rounded-xl border bg-white p-5 space-y-3"><h2 className="text-xl font-semibold">Daily reconciliation</h2>
      <label>Collection/refund date (Asia/Kolkata)<input aria-label="Reconciliation date" type="date" value={day} onChange={e=>setDay(e.target.value)} className={field}/></label>
      <p>Gross {money(daily.gross)} · Cash {money(daily.cash)} · Counter UPI {money(daily.upi)} · Verified online {money(daily.online)} · Refunds {money(daily.refunds)} · Net {money(daily.net)}</p>
      <p>Across all loaded appointments: outstanding {money(daily.outstanding)} · overpayments {money(daily.overpayment)}. Refunds are attributed to the day they were recorded.</p>
      <details><summary>Collection and refund entries</summary><ul className="space-y-2">{daily.entries.map(c=><li key={c.id}><Link className="underline" href={`/reception/billing/receipts/${c.id}`}>{c.receipt_number}</Link> · {money(c.amount_paise)} · {c.method} · {c.reference||"Cash"} · {c.actor_name}</li>)}{daily.refund_entries.map(r=><li key={r.id}>Refund {money(r.amount_paise)} · original {r.collection_id} · {r.external_reference} · {r.actor_name} · {r.reason}</li>)}</ul></details>
      <button className="underline" onClick={()=>reload().catch(e=>setError(e.message))}>Refresh ledger</button>
      <details><summary>Online orders and unresolved payments</summary>{orders.length===0?<p>No online orders.</p>:orders.map(o=><p key={o.reservation_id}>{o.appointment_reference} · {money(o.amount_paise)} · {o.status} · {o.order_id||`Unresolved reservation ${o.reservation_id}`}</p>)}<p>Creating, pending and failed orders are not receipts. Check provider evidence before collecting again. A late capture may create an overpayment requiring an external refund.</p></details>
    </section>
    <section className="grid gap-5 lg:grid-cols-2"><div className="space-y-3"><h2 className="text-xl font-semibold">Find consultation charge</h2>
      <input aria-label="Search charges" placeholder="Patient, MRN or booking reference" className={field} value={query} onChange={e=>setQuery(e.target.value)}/>
      <div className="max-h-96 overflow-y-auto space-y-2">{charges.filter(c=>`${c.patient_name} ${c.patient_code} ${c.appointment_reference}`.toLowerCase().includes(query.toLowerCase())).map(c=><button disabled={!!pending||busy} key={c.id} onClick={()=>{setSelected(c.id);setOriginal("");setConfirmed(false);setAmount("");setError("");}} className={`w-full text-left rounded border p-3 ${selected===c.id?"border-teal-700 bg-teal-50":"bg-white"}`}>
        {c.patient_name} · {c.patient_code}<br/>{c.appointment_reference} · {c.appointment_date} · {c.doctor_name}<br/>Outstanding {money(billingTotals(c).outstanding)} {c.cancelled&&"· Cancelled"} {c.legacy_unverified&&"· Previous online payment needs verification"}</button>)}</div></div>
    {charge&&totals&&<div className="rounded-xl border bg-white p-5 space-y-3"><h2 className="text-xl font-semibold">{charge.appointment_reference}</h2>
      <p>Fee {money(totals.due)} · Received {money(totals.gross)} · Refunded {money(totals.refunds)} · Outstanding {money(totals.outstanding)} · Overpayment {money(totals.overpayment)}</p>
      {charge.legacy_unverified&&<p className="text-amber-800">A previous online payment requires provider reconciliation. Counter collection is blocked.</p>}
      <fieldset disabled={busy||!!pending} className="space-y-3"><label>Action<select className={field} value={action} onChange={e=>{setAction(e.target.value as BillingCommand["action"]);setConfirmed(false);}}><option value="collect">Collect consultation fee</option><option value="defer">Defer fee</option>{admin&&<option value="refund">Record external refund</option>}</select></label>
      {action!=="defer"&&<label>Amount (INR)<input aria-label="Amount INR" className={field} inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label>}
      {action==="collect"&&<label>Method<select className={field} value={method} onChange={e=>{setMethod(e.target.value as "cash"|"upi");setConfirmed(false);}}><option value="cash">Cash</option><option value="upi">Counter UPI, manually verified</option></select></label>}
      {action==="refund"&&<><p>This records a refund already processed outside this system. It does not send money.</p><label>Original collection<select className={field} value={original} onChange={e=>setOriginal(e.target.value)}><option value="">Select collection</option>{charge.collections.map(c=><option key={c.id} value={c.id}>{c.receipt_number} · {money(c.amount_paise-charge.refunds.filter(r=>r.collection_id===c.id).reduce((n,r)=>n+r.amount_paise,0))} refundable</option>)}</select></label></>}
      {action!=="defer"&&<label>Transaction reference {method==="cash"&&action==="collect"?"(optional)":"(required)"}<input className={field} value={reference} onChange={e=>setReference(e.target.value)} maxLength={150}/></label>}
      {action!=="collect"&&<label>Reason<textarea className={field} value={reason} onChange={e=>setReason(e.target.value)} maxLength={500}/></label>}
      {action!=="defer"&&<label className="flex gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{action==="refund"?"I confirmed the external refund was completed.":method==="upi"?"I verified this UPI payment in the hospital account.":"I received this cash."}</label>}
      </fieldset><button disabled={busy||(action==="collect"&&(charge.legacy_unverified||totals.outstanding===0))} className="rounded bg-teal-800 px-4 py-2 text-white disabled:opacity-50" onClick={submit}>{busy?"Saving…":pending?"Retry same request":"Save financial entry"}</button>
      {pending&&<p>Response unresolved. Form locked; retry the same request to recover its result.</p>}
      <h3 className="font-semibold">Receipts</h3>{charge.collections.map(c=><p key={c.id}><Link className="block break-all underline" href={`/reception/billing/receipts/${c.id}`}>{c.receipt_number} · {money(c.amount_paise)} · {c.method}</Link></p>)}
      {charge.deferrals.map(d=><p key={d.id}>Deferred: {d.reason} · {d.actor_name} · {new Date(d.created_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</p>)}
    </div>}</section>
  </div>;
}

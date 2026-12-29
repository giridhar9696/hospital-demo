import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {billingTotals,billingDay,billingOverview,demoBilling,demoBillingCommand,parseBillingCommand} from "../src/backend/data/billing-rules.ts";
const staff={id:"staff",role:"receptionist",full_name:"Synthetic Reception"},admin={id:"admin",role:"hospital_admin",full_name:"Synthetic Admin"};
function fixture(){return {appointments:[{id:"a",reference:"TEST-1",patient_id:"p",patient_name:"Synthetic Patient",doctor_name:"Synthetic Doctor",appointment_date:"2026-12-28",consultation_fee:1000,status:"confirmed",payment_status:"pay_at_hospital"}],patients:[{id:"p",patient_code:"MRN-1"}],reception_visits:[],payments:[{reference_id:"a",reference_type:"appointment",status:"pay_at_hospital"}],audit_logs:[]};}
function input(s,extra={}){return parseBillingCommand({action:"collect",charge_id:demoBilling(s,staff)[0].id,request_id:randomUUID(),amount_paise:100000,method:"cash",confirmed:true,reference:"",reason:"",...extra});}
test("money validation rejects unconfirmed UPI, fractional paise, invalid IDs and unsupported methods",()=>{
 const s=fixture();for(const x of [null,{}])assert.throws(()=>parseBillingCommand(x));
 const base=input(s);for(const extra of [{amount_paise:"100"},{amount_paise:true},{amount_paise:1.1},{amount_paise:0},{amount_paise:1e12},{confirmed:false},{request_id:"bad"},{method:"card"},{method:"upi",reference:""}])assert.throws(()=>parseBillingCommand({...base,...extra}));
 assert.equal(parseBillingCommand({...base,action:"defer",method:"upi",reason:"Patient will pay later",reference:""}).action,"defer");
});
test("cash retries return one receipt; altered request reuse and a second full collection fail",()=>{
 const s=fixture(),command=input(s),first=demoBillingCommand(s,command,staff);
 assert.deepEqual(demoBillingCommand(s,command,staff),first);assert.equal(s.billing_collections.length,1);
 assert.throws(()=>demoBillingCommand(s,command,admin),/different details/);
 assert.throws(()=>demoBillingCommand(s,{...command,amount_paise:10},staff),/different details/);
 assert.throws(()=>demoBillingCommand(s,{...command,request_id:randomUUID()},staff),/outstanding/);
 assert.equal(billingTotals(demoBilling(s,staff)[0]).outstanding,0);assert.equal(s.appointments[0].payment_status,"paid");
 assert.equal(s.appointments[0].status,"confirmed");
 s.appointments[0].patient_name="Renamed Patient";assert.equal(s.billing_collections[0].patient_name,"Synthetic Patient");
});
test("UPI requires confirmation and a unique reference across charges",()=>{
 const s=fixture();const command=input(s,{method:"upi",reference:"UPI-12345",amount_paise:50000});demoBillingCommand(s,command,staff);
 assert.throws(()=>demoBillingCommand(s,{...command,request_id:randomUUID()},staff),/already been recorded/);
 demoBillingCommand(s,input(s,{method:"cash",amount_paise:50000}),staff);assert.equal(s.billing_collections.length,2);
});
test("deferral leaves fee due and clinical status untouched; patient and doctor cannot access billing",()=>{
 const s=fixture();demoBillingCommand(s,input(s,{action:"defer",reason:"Patient will return to pay",amount_paise:0}),staff);
 assert.equal(billingTotals(demoBilling(s,staff)[0]).outstanding,100000);assert.equal(s.appointments[0].status,"confirmed");
 for(const role of ["patient","doctor"]){assert.throws(()=>demoBilling(s,{...staff,role}),/access/);assert.throws(()=>demoBillingCommand(s,input(s),{...staff,role}),/access/);}
});
test("external refunds require admin, retain original receipt and cannot exceed original less earlier refunds",()=>{
 const s=fixture();demoBillingCommand(s,input(s),staff);const receipt=structuredClone(s.billing_collections[0]);
 const refund=input(s,{action:"refund",collection_id:receipt.id,amount_paise:40000,reference:"REFUND-123",reason:"Externally completed refund"});
 assert.throws(()=>demoBillingCommand(s,refund,staff),/administrators/);const saved=demoBillingCommand(s,refund,admin);assert.deepEqual(demoBillingCommand(s,refund,admin),saved);
 assert.throws(()=>demoBillingCommand(s,{...refund,request_id:randomUUID(),amount_paise:70000,reference:"REFUND-456"},admin),/refundable/);
 assert.throws(()=>demoBillingCommand(s,{...refund,request_id:randomUUID()},admin),/reference/);
 assert.deepEqual(s.billing_collections[0],receipt);assert.equal(billingTotals(demoBilling(s,staff)[0]).outstanding,40000);assert.equal(s.appointments[0].payment_status,"pending");
});
test("late online capture and cancellation preserve real collections, overpayment and refund-day reconciliation",()=>{
 const s=fixture();demoBillingCommand(s,input(s),staff);const charge=demoBilling(s,staff)[0];
 s.billing_collections.push({...s.billing_collections[0],id:randomUUID(),method:"razorpay",request_id:randomUUID(),receipt_number:"NIV-ONLINE",reference:"pay_TEST",created_at:"2026-12-28T19:00:00Z"});
 s.billing_collections[0].created_at="2026-12-28T18:29:59Z";
 let c=demoBilling(s,staff)[0];assert.equal(billingTotals(c).overpayment,100000);
 s.appointments[0].status="cancelled";c=demoBilling(s,staff)[0];assert.equal(billingTotals(c).due,0);assert.equal(billingTotals(c).overpayment,200000);
 demoBillingCommand(s,input(s,{action:"refund",collection_id:c.collections[0].id,reference:"REFUND-DAY",amount_paise:100000,reason:"Cancellation refund"}),admin);
 s.billing_refunds[0].created_at="2026-12-29T10:00:00Z";
 c=demoBilling(s,staff)[0];assert.equal(billingTotals(c).overpayment,100000);
 const day1=billingDay([c],"2026-12-28"),day2=billingDay([c],"2026-12-29");assert.equal(day1.cash,100000);assert.equal(day1.online,0);assert.equal(day2.online,100000);assert.equal(day2.refunds,100000);assert.equal(day2.net,0);
 assert.equal(charge.appointment_id,c.appointment_id);
});
test("unverified legacy paid bookings block further collection",()=>{
 const s=fixture();s.appointments[0].payment_status="paid";assert.equal(demoBilling(s,staff)[0].legacy_unverified,true);assert.throws(()=>demoBillingCommand(s,input(s),staff),/reconciliation/);
});
test("dashboard totals use actual ledger entries and refund months across a year boundary",()=>{
 const s=fixture();demoBillingCommand(s,input(s),staff);s.billing_collections[0].created_at="2026-12-31T18:00:00Z";
 demoBillingCommand(s,input(s,{action:"refund",amount_paise:20000,collection_id:s.billing_collections[0].id,reference:"REFUND-MONTH",reason:"External refund completed"}),admin);s.billing_refunds[0].created_at="2026-12-31T19:00:00Z";
 const overview=billingOverview(demoBilling(s,staff),"2027-01-01");assert.equal(overview.net_paise,80000);assert.deepEqual(overview.months.map(m=>[m.key,m.net_paise]),[["2026-11",0],["2026-12",100000],["2027-01",-20000]]);
});

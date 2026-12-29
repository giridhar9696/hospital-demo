import type { NivaraStore, SessionUser } from "../../types/index";
import type { BillingCharge, BillingCommand, BillingEntry, BillingRefund, BillingDeferral } from "../../types/billing";

export class BillingError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export function billingAccess(user: SessionUser) {
  if (!["receptionist", "hospital_admin", "super_admin"].includes(user.role)) throw new BillingError(403, "Billing access required.");
}
export function parseBillingCommand(value: unknown): BillingCommand {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new BillingError(400, "Invalid billing request.");
  const x = value as Record<string, unknown>;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!["collect", "refund", "defer"].includes(String(x.action)) || typeof x.request_id !== "string" || !uuid.test(x.request_id) || typeof x.charge_id !== "string" || !uuid.test(x.charge_id)) throw new BillingError(400, "Invalid billing action or request identifier.");
  const command: BillingCommand = { action: x.action as BillingCommand["action"], request_id: x.request_id, charge_id: x.charge_id,
    amount_paise: Number(x.amount_paise ?? 0), method: x.method === "upi" ? "upi" : "cash", reference: typeof x.reference === "string" ? x.reference.trim() : "",
    confirmed: x.confirmed === true, reason: typeof x.reason === "string" ? x.reason.trim() : "", collection_id: typeof x.collection_id === "string" ? x.collection_id : null };
  if (command.reference.length > 150 || command.reason.length > 500) throw new BillingError(400, "Reference or reason is too long.");
  if (command.action !== "defer" && (typeof x.amount_paise !== "number" || !Number.isSafeInteger(command.amount_paise) || command.amount_paise <= 0 || command.amount_paise > 100000000 || !command.confirmed)) throw new BillingError(400, "Enter a positive amount and confirm funds were received or refunded externally.");
  if (command.action === "collect" && (x.method !== "cash" && x.method !== "upi")) throw new BillingError(400, "Choose cash or counter UPI.");
  if ((command.action === "refund" || command.action === "defer") && command.reason.length < 5) throw new BillingError(400, "Provide a reason of at least five characters.");
  if ((command.action === "refund" || (command.action === "collect" && command.method === "upi")) && command.reference.length < 5) throw new BillingError(400, "Provide the external transaction reference.");
  if (command.action === "refund" && (!command.collection_id || !uuid.test(command.collection_id))) throw new BillingError(400, "Select the original collection.");
  return command;
}
export function billingTotals(charge: BillingCharge) {
  const gross = charge.collections.reduce((n, c) => n + c.amount_paise, 0);
  const refunds = charge.refunds.reduce((n, r) => n + r.amount_paise, 0);
  const due = charge.cancelled ? 0 : charge.amount_paise;
  return { due, gross, refunds, net: gross - refunds, outstanding: Math.max(due - gross + refunds, 0), overpayment: Math.max(gross - refunds - due, 0) };
}
export function billingDay(charges: BillingCharge[], day: string) {
  const onDay = (stamp: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(stamp)) === day;
  const entries = charges.flatMap(c => c.collections).filter(c => onDay(c.created_at));
  const refunds = charges.flatMap(c => c.refunds).filter(r => onDay(r.created_at));
  const gross = entries.reduce((n, c) => n + c.amount_paise, 0);
  const refunded = refunds.reduce((n, r) => n + r.amount_paise, 0);
  return { gross, refunds: refunded, net: gross - refunded,
    cash: entries.filter(c => c.method === "cash").reduce((n, c) => n + c.amount_paise, 0),
    upi: entries.filter(c => c.method === "upi").reduce((n, c) => n + c.amount_paise, 0),
    online: entries.filter(c => c.method === "razorpay").reduce((n, c) => n + c.amount_paise, 0),
    outstanding: charges.reduce((n, c) => n + billingTotals(c).outstanding, 0),
    overpayment: charges.reduce((n, c) => n + billingTotals(c).overpayment, 0), entries, refund_entries: refunds };
}
export function billingOverview(charges:BillingCharge[], today:string) {
  const [year,month]=today.split('-').map(Number);
  const localMonth=(stamp:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date(stamp)).slice(0,7);
  return { net_paise:charges.reduce((n,c)=>n+billingTotals(c).net,0), months:Array.from({length:3},(_,i)=>{
    const date=new Date(Date.UTC(year,month-3+i,1)),key=date.toISOString().slice(0,7);
    const gross=charges.flatMap(c=>c.collections).filter(c=>localMonth(c.created_at)===key).reduce((n,c)=>n+c.amount_paise,0);
    const refunds=charges.flatMap(c=>c.refunds).filter(r=>localMonth(r.created_at)===key).reduce((n,r)=>n+r.amount_paise,0);
    return {key,month:new Intl.DateTimeFormat('en',{month:'short',year:'2-digit',timeZone:'UTC'}).format(date),net_paise:gross-refunds};
  })};
}
export function demoBilling(store: NivaraStore, user: SessionUser): BillingCharge[] {
  billingAccess(user);
  store.billing_charge_ids ||= {};
  for (const a of store.appointments) store.billing_charge_ids[a.id] ||= crypto.randomUUID();
  return store.appointments.map(a => ({ id: store.billing_charge_ids![a.id], appointment_id: a.id, visit_id: store.reception_visits?.find(v => v.appointment_id === a.id)?.id ?? null,
    appointment_reference: a.reference, patient_name: a.patient_name, patient_code: store.patients.find(p => p.id === a.patient_id)?.patient_code || "",
    doctor_name: a.doctor_name, appointment_date: a.appointment_date, amount_paise: a.consultation_fee * 100, cancelled: a.status === "cancelled",
    legacy_unverified: a.payment_status === "paid" && !(store.billing_collections || []).some(c => c.charge_id === store.billing_charge_ids![a.id]),
    collections: (store.billing_collections || []).filter(c => c.charge_id === store.billing_charge_ids![a.id]), refunds: (store.billing_refunds || []).filter(r => (store.billing_collections || []).some(c => c.id === r.collection_id && c.charge_id === store.billing_charge_ids![a.id])),
    deferrals: (store.billing_deferrals || []).filter(d => d.charge_id === store.billing_charge_ids![a.id]) }));
}
export function demoBillingCommand(store: NivaraStore, input: BillingCommand, user: SessionUser) {
  billingAccess(user);
  if (input.action === "refund" && !["hospital_admin", "super_admin"].includes(user.role)) throw new BillingError(403, "Only administrators can record externally processed refunds.");
  store.billing_collections ||= []; store.billing_refunds ||= []; store.billing_deferrals ||= []; store.billing_requests ||= [];
  const signature = JSON.stringify(input);
  const prior = store.billing_requests.find(r => r.id === input.request_id);
  if (prior) { if (prior.signature !== signature || prior.actor_id !== user.id) throw new BillingError(409, "This request identifier was used for different details."); return prior.result; }
  const charge = demoBilling(store, user).find(c => c.id === input.charge_id);
  if (!charge) throw new BillingError(404, "Charge not found.");
  const id = crypto.randomUUID(), created_at = new Date().toISOString();
  const common = { id, created_at, actor_id: user.id, actor_name: user.full_name, request_id: input.request_id };
  if (input.action === "collect") {
    if (charge.legacy_unverified) throw new BillingError(409, "A previous online payment needs provider reconciliation before collecting again.");
    if (input.amount_paise > billingTotals(charge).outstanding) throw new BillingError(409, "Amount exceeds the current outstanding balance. Refresh before collecting.");
    if (input.method === "upi" && store.billing_collections.some(c => c.method === "upi" && c.reference === input.reference)) throw new BillingError(409, "This UPI reference has already been recorded.");
    const entry: BillingEntry = { ...common, charge_id: charge.id, amount_paise: input.amount_paise, method: input.method, reference: input.reference,
      receipt_number: `NIV-${id.toUpperCase()}`, patient_name: charge.patient_name, patient_code: charge.patient_code, appointment_reference: charge.appointment_reference, doctor_name: charge.doctor_name };
    store.billing_collections.push(entry);
  } else if (input.action === "refund") {
    const original = charge.collections.find(c => c.id === input.collection_id);
    if (!original || input.amount_paise > original.amount_paise - charge.refunds.filter(r => r.collection_id === original.id).reduce((n, r) => n + r.amount_paise, 0)) throw new BillingError(409, "Refund exceeds the original collection's refundable amount.");
    if (store.billing_refunds.some(r => r.external_reference === input.reference)) throw new BillingError(409, "Refund reference already recorded.");
    const refund: BillingRefund = { ...common, collection_id: original.id, amount_paise: input.amount_paise, external_reference: input.reference, reason: input.reason };
    store.billing_refunds.push(refund);
  } else {
    const deferral: BillingDeferral = { ...common, charge_id: charge.id, reason: input.reason }; store.billing_deferrals.push(deferral);
  }
  const result = { id, action: input.action };
  if (input.action !== "defer") {
    const updated=demoBilling(store,user).find(c=>c.id===charge.id)!;
    const total=billingTotals(updated);
    const appointment=store.appointments.find(a=>a.id===charge.appointment_id)!;
    appointment.payment_status=total.net>=charge.amount_paise?"paid":"pending";
    for(const payment of store.payments.filter(p=>p.reference_id===appointment.id&&p.reference_type==="appointment")) payment.status=appointment.payment_status;
  }
  store.billing_requests.push({ id: input.request_id, signature, actor_id: user.id, result });
  store.audit_logs.unshift({ id: crypto.randomUUID(), actor_name: user.full_name, actor_role: user.role, action: input.action, entity_type: "billing", entity_ref: id, created_at });
  return result;
}

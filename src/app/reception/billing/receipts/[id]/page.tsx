import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getSessionUser, sessionHome } from "@/backend/auth/session";
import { getBilling } from "@/backend/data/billing";
import { isReceptionRole } from "@/lib/utils";
import { ReceiptPrint } from "@/frontend/components/reception/receipt-print";
export const dynamic="force-dynamic";
export default async function ReceiptPage({params}:{params:Promise<{id:string}>}) {
  const user=await getSessionUser();if(!user)redirect("/login");if(!isReceptionRole(user.role))redirect(sessionHome(user.role));
  const {id}=await params;const charges=await getBilling(user);const charge=charges.find(c=>c.collections.some(e=>e.id===id));const entry=charge?.collections.find(e=>e.id===id);if(!charge||!entry)notFound();
  const money=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(n/100);
  return <main className="patient-summary mx-auto max-w-3xl p-8 text-slate-900"><div className="no-print flex justify-between"><Link href="/reception/billing">Back to billing</Link><ReceiptPrint/></div><header className="my-8 border-b pb-5"><h1 className="text-2xl font-bold">Nivarana Hospital · Collection receipt</h1><p>{entry.receipt_number}</p></header>
    <dl className="space-y-3"><div><dt>Patient</dt><dd>{entry.patient_name} · {entry.patient_code}</dd></div><div><dt>Consultation</dt><dd>{entry.appointment_reference} · {entry.doctor_name}</dd></div><div><dt>Received</dt><dd className="text-2xl">{money(entry.amount_paise)}</dd></div><div><dt>Method / reference</dt><dd>{entry.method} · {entry.reference||"Cash received"}</dd></div><div><dt>Recorded by</dt><dd>{entry.actor_name}</dd></div><div><dt>Date (Asia/Kolkata)</dt><dd>{new Date(entry.created_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</dd></div></dl>
    <footer className="mt-8 border-t pt-4"><p>This receipt preserves the original collection. Refunds are separate ledger entries.</p>{charge.refunds.filter(r=>r.collection_id===id).map(r=><p key={r.id}>External refund {money(r.amount_paise)} · {r.external_reference} · {r.reason}</p>)}</footer></main>;
}

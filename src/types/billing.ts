export interface BillingEntry {
  id: string; charge_id: string; amount_paise: number; method: "cash" | "upi" | "razorpay";
  reference: string; actor_id: string | null; actor_name: string; created_at: string;
  request_id: string; receipt_number: string; patient_name: string; patient_code: string;
  appointment_reference: string; doctor_name: string;
}
export interface BillingRefund {
  id: string; collection_id: string; amount_paise: number; external_reference: string;
  reason: string; actor_id: string; actor_name: string; created_at: string; request_id: string;
}
export interface BillingDeferral {
  id: string; charge_id: string; reason: string; actor_id: string; actor_name: string; created_at: string; request_id: string;
}
export interface BillingCharge {
  id: string; appointment_id: string; visit_id: string | null; appointment_reference: string;
  patient_name: string; patient_code: string; doctor_name: string; appointment_date: string;
  amount_paise: number; cancelled: boolean; legacy_unverified: boolean;
  collections: BillingEntry[]; refunds: BillingRefund[]; deferrals: BillingDeferral[];
}
export interface BillingCommand {
  action: "collect" | "refund" | "defer"; request_id: string; charge_id: string;
  amount_paise: number; method: "cash" | "upi"; reference: string; confirmed: boolean;
  reason: string; collection_id: string | null;
}

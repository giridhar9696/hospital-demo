import type { SessionUser } from "@/types";
import type { BillingCharge, BillingCommand } from "@/types/billing";
import { isDemoMode } from "./mode";
import { callDatabase } from "./database";
import { mutateStore } from "./store";
import { BillingError, billingAccess, demoBilling, demoBillingCommand } from "./billing-rules";

export async function getBilling(user: SessionUser): Promise<BillingCharge[]> {
  billingAccess(user);
  if (!isDemoMode()) return callDatabase("billing_read", {});
  return mutateStore(store => demoBilling(store, user));
}
export async function saveBilling(input: BillingCommand, user: SessionUser) {
  billingAccess(user);
  if (input.action === "refund" && !["hospital_admin","super_admin"].includes(user.role)) throw new BillingError(403,"Only administrators can record externally processed refunds.");
  if (!isDemoMode()) return callDatabase<{id:string;action:string}>("billing_command", { p_input: input });
  return mutateStore(store => demoBillingCommand(store, input, user));
}
export async function getGatewayStatus(user:SessionUser):Promise<{appointment_reference:string;order_id:string|null;reservation_id:string;amount_paise:number;status:string;created_at:string}[]> {
  billingAccess(user);
  return isDemoMode()?[]:callDatabase("billing_gateway_status",{});
}

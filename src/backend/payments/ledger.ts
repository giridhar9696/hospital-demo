import "server-only";
import { createClient } from "@supabase/supabase-js";
import { isDemoMode } from "@/backend/data/mode";
import { isRazorpayConfigured } from "./razorpay";
export function onlinePaymentsEnabled() {
  return !isDemoMode() && process.env.NIVARA_ONLINE_PAYMENTS_ENABLED === "true" && isRazorpayConfigured()
    && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.RAZORPAY_WEBHOOK_SECRET);
}
export async function gatewayDatabase<T>(name: string, values: Record<string, unknown>): Promise<T> {
  if (!onlinePaymentsEnabled()) throw new Error("Online payments are not activated.");
  const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await client.rpc(name,values);
  if(error)throw new Error("Gateway ledger posting unavailable.");
  return data as T;
}
export {paymentEntity} from "./gateway-rules";

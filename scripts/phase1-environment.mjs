import path from "node:path";
import { randomBytes, randomUUID } from "node:crypto";

// Phase 1 deliberately exercises demo behavior with disposable data and no provider access.
export function createPhase1Environment(inherited = process.env) {
  return {
    ...inherited,
    NODE_ENV: "production",
    NIVARA_DEMO_MODE: "true",
    VERCEL_ENV: "development",
    NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3101",
    NEXT_PUBLIC_SUPABASE_URL: "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
    SUPABASE_SERVICE_ROLE_KEY: "",
    NEXT_PUBLIC_RAZORPAY_KEY_ID: "",
    RAZORPAY_KEY_SECRET: "",
    RAZORPAY_WEBHOOK_SECRET: "",
    NIVARA_ONLINE_PAYMENTS_ENABLED: "false",
    DEMO_SESSION_SECRET: randomBytes(32).toString("hex"),
    NIVARA_DEMO_DATA_DIR: path.join(process.cwd(), "data", "phase1", randomUUID()),
  };
}

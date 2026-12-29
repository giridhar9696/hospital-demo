import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createPhase1Environment } from "./phase1-environment.mjs";

test("local regression overrides inherited provider credentials and isolates its records", () => {
  const keys = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"];
  const inherited = Object.fromEntries(keys.map((key) => [key, "must-not-be-used"]));
  inherited.DEMO_SESSION_SECRET = "must-not-be-used";
  const first = createPhase1Environment(inherited);
  const second = createPhase1Environment(inherited);
  for (const key of keys) assert.equal(first[key], "");
  assert.equal(inherited.RAZORPAY_KEY_SECRET, "must-not-be-used");
  assert.equal(first.DEMO_SESSION_SECRET.length, 64);
  assert.notEqual(first.DEMO_SESSION_SECRET, second.DEMO_SESSION_SECRET);
  assert.equal(path.dirname(first.NIVARA_DEMO_DATA_DIR), path.join(process.cwd(), "data", "phase1"));
  assert.notEqual(first.NIVARA_DEMO_DATA_DIR, second.NIVARA_DEMO_DATA_DIR);
});

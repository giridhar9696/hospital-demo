import test from "node:test";
import assert from "node:assert/strict";
import { isAdminRole, isReceptionRole, sessionHome } from "../src/lib/utils.ts";
import { isDemoMode } from "../src/backend/data/mode.ts";

test("staff entry points and administrator permissions match their roles", () => {
  assert.equal(isAdminRole("receptionist"), false);
  assert.equal(isAdminRole("doctor"), false);
  assert.equal(isReceptionRole("receptionist"), true);
  assert.equal(isReceptionRole("patient"), false);
  assert.equal(isAdminRole("hospital_admin"), true);
  assert.equal(sessionHome("doctor"), "/staff");
  assert.equal(sessionHome("receptionist"), "/reception");
  assert.equal(sessionHome("patient"), "/patient/dashboard");
});

test("demo mode requires opt-in and cannot override database or production configuration", () => {
  const keys = ["NIVARA_DEMO_MODE", "VERCEL_ENV", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"];
  const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    for (const key of keys) delete process.env[key];
    assert.equal(isDemoMode(), false);
    process.env.NIVARA_DEMO_MODE="true";
    assert.equal(isDemoMode(), true);
    process.env.NEXT_PUBLIC_SUPABASE_URL="https://test.invalid";
    assert.equal(isDemoMode(), false);
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.VERCEL_ENV="production";
    assert.equal(isDemoMode(), false);
  } finally {
    for (const key of keys) {
      if (original[key] === undefined) delete process.env[key]; else process.env[key]=original[key];
    }
  }
});

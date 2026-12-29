import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { access } from "node:fs/promises";
import { createPhase1Environment } from "./phase1-environment.mjs";

for (const configured of [false, true]) {
  test(`operations fail closed with ${configured ? "unreachable" : "absent"} database configuration`, { timeout: 60000 }, async (t) => {
    const port = configured ? 3103 : 3102;
    const env = { ...createPhase1Environment(), NIVARA_DEMO_MODE: "false" };
    if (configured) {
      env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:1";
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "unreachable-test-key";
    }
    const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], { env, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    let spawnError;
    child.on("error", (error) => { spawnError = error; });
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => { output = (output + chunk).slice(-4000); });
    t.after(async () => {
      if (child.exitCode === null && !spawnError) { const exited = once(child, "exit"); child.kill(); await exited; }
      await assert.rejects(access(env.NIVARA_DEMO_DATA_DIR), { code: "ENOENT" });
    });
    for (let attempt = 0; !output.includes("Ready in"); attempt++) {
      if (spawnError) throw spawnError;
      assert.equal(child.exitCode, null, output);
      assert.ok(attempt < 250, output);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const request = (route, body) => fetch(`http://127.0.0.1:${port}${route}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    // A missing database may still display public information, never a demo staff sign-in.
    if (!configured) {
      const loginPage = await request("/login");
      assert.equal(loginPage.status, 200);
      assert.ok(!(await loginPage.text()).includes("Quick portal access"));
    }
    const login = await request("/api/auth/login", { demoRole: "admin", email: "local@example.test", password: "local-only-password" });
    assert.notEqual(login.status, 200);
    assert.equal(login.headers.getSetCookie().length, 0);
    assert.equal((await request("/api/appointments")).status, 401);
    assert.equal((await request("/api/payments/verify", { demo: true, order_id: "synthetic" })).status, 503);
    const slots = await request("/api/slots?doctorId=10000000-0000-4000-8000-000000000031&date=2099-01-01");
    assert.equal(slots.status, 500, "failed database reads must not return seed availability");
    const booking = await request("/api/appointments", {
      department_id: "20000000-0000-4000-8000-000000000001", doctor_id: "10000000-0000-4000-8000-000000000031",
      appointment_date: "2099-01-01", slot_time: "10:00", patient_name: "Synthetic Patient",
      patient_email: "local@example.test", patient_phone: "9999999999", payment_method: "pay_at_hospital",
    });
    assert.equal(booking.status, 500, "failed database writes must not report demo success");
  });
}

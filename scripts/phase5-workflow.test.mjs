import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { createPhase1Environment } from "./phase1-environment.mjs";
import { createClinicalFixture, clinicalPreviewEmail, clinicalOtherEmail, clinicalPreviewVisit } from "./phase5-fixture.mjs";

test("clinical HTTP access, draft recovery, concurrent finalization and print privacy", { timeout: 60000 }, async (t) => {
  const env = createPhase1Environment(); const fixture = createClinicalFixture();
  await mkdir(env.NIVARA_DEMO_DATA_DIR, { recursive: true });
  const file = path.join(env.NIVARA_DEMO_DATA_DIR, "nivara-demo.json"); await writeFile(file, JSON.stringify(fixture));
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3105"], { env, stdio: ["ignore", "pipe", "pipe"] });
  let output = ""; let spawnError;
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => { output = (output + chunk).slice(-3000); });
  child.on("error", (error) => { spawnError = error; });
  t.after(async () => { if (child.exitCode === null && !spawnError) { const exited = once(child, "exit"); child.kill(); await exited; } });
  for (let n = 0; !output.includes("Ready in"); n++) { if (spawnError) throw spawnError; assert.equal(child.exitCode, null, output); assert.ok(n < 150, output); await new Promise((r) => setTimeout(r, 100)); }
  const request = (route, body, cookie = "") => fetch(`http://127.0.0.1:3105${route}`, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json", cookie }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  const cookies = (r) => r.headers.getSetCookie().map((s) => s.split(";")[0]).join("; ");
  const login = await request("/api/auth/login", { email: clinicalPreviewEmail, password: "local-test-only" }); assert.equal(login.status, 200);
  const doctorCookie = cookies(login); assert.equal((await login.json()).redirect, "/staff");
  const otherCookie = cookies(await request("/api/auth/login", { email: clinicalOtherEmail, password: "local-test-only" }));
  const adminCookie = cookies(await request("/api/auth/login", { demoRole: "admin" }));
  const patientCookie = cookies(await request("/api/auth/login", { demoRole: "patient" }));
  const api = `/api/consultations/${clinicalPreviewVisit}`;
  assert.equal((await request(api)).status, 401);
  for (const cookie of [otherCookie, adminCookie, patientCookie]) {
    assert.equal((await request(api, undefined, cookie)).status, 403);
    assert.equal((await request(api + "?summary=true", undefined, cookie)).status, 403);
    assert.equal((await request(api, { action: "draft", version: 0, request_id: randomUUID(), approved: false,
      body: { history: "", allergies: "", symptoms: "", findings: "", assessment: "", advice: "", internal_notes: "", patient_summary: "", follow_up: "" } }, cookie)).status, 403);
  }
  assert.equal((await request(`/staff/consultations/${clinicalPreviewVisit}`, undefined, doctorCookie)).status, 200);
  const initial = await (await request(api, undefined, doctorCookie)).json();
  assert.equal(initial.consultation.note, null); assert.equal(initial.consultation.history.length, 1);
  assert.equal((await request(api + "?summary=true", undefined, doctorCookie)).status, 409);
  const body = { history: "HISTORY_HTTP_INTERNAL", allergies: "ALLERGY_HTTP_INTERNAL", symptoms: "Symptoms", findings: "Findings", assessment: "Assessment", advice: "Advice", internal_notes: "HTTP_SECRET_SENTINEL", patient_summary: "Approved patient summary via HTTP", follow_up: "Review in seven days" };
  const draft = { action: "draft", version: 0, request_id: randomUUID(), approved: false, body };
  assert.equal((await request(api, draft, doctorCookie)).status, 200);
  assert.equal((await request(api, draft, doctorCookie)).status, 409);
  const recovered = await (await request(api, undefined, doctorCookie)).json(); assert.equal(recovered.consultation.note.body.internal_notes, "HTTP_SECRET_SENTINEL");
  const finalize = { ...draft, action: "finalize", version: 1, request_id: randomUUID(), approved: true };
  const race = await Promise.all([request(api, finalize, doctorCookie), request(api, finalize, doctorCookie)]);
  assert.deepEqual(race.map((r) => r.status), [200, 200]);
  const amend = { action: "amend", version: 2, request_id: randomUUID(), approved: false, amendment: "HTTP_INTERNAL_CORRECTION", reason: "Correction after clinical review", patient_summary: null, follow_up: null };
  assert.equal((await request(api, amend, doctorCookie)).status, 200);
  assert.equal((await request(api, amend, doctorCookie)).status, 200);
  const summaryResponse = await request(api + "?summary=true", undefined, doctorCookie); assert.equal(summaryResponse.status, 200);
  const summary = await summaryResponse.json(); assert.equal(summary.summary.patient_summary, body.patient_summary);
  assert.equal(summary.summary.amendments.length, 0);
  assert.ok(!JSON.stringify(summary).includes("INTERNAL")); assert.ok(!JSON.stringify(summary).includes("HTTP_SECRET_SENTINEL"));
  assert.equal((await request(`/staff/consultations/${clinicalPreviewVisit}/summary`, undefined, doctorCookie)).status, 200);
  const saved = JSON.parse(await readFile(file, "utf8"));
  assert.equal(saved.clinical_notes.filter((n) => n.visit_id === clinicalPreviewVisit).length, 1);
  assert.equal(saved.queue_events.filter((e) => e.visit_id === clinicalPreviewVisit && e.action === "complete").length, 1);
  assert.equal(saved.reception_visits.find((v) => v.id === clinicalPreviewVisit).status, "completed");
  assert.equal(saved.payments.find((p) => p.id === "phase5-payment").status, "pay_at_hospital");
});

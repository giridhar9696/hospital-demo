// Browser rehearsal only. Generated sessions work solely in this disposable local demo.
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { createHmac } from "node:crypto";
import path from "node:path";
import { createPhase1Environment } from "./phase1-environment.mjs";
import { createInitialSeed } from "../src/backend/data/seed.ts";
import { hospitalNow } from "../src/backend/data/queue-rules.ts";

const env = createPhase1Environment();
env.NEXT_PUBLIC_SITE_URL = "http://127.0.0.1:3104";
const data = createInitialSeed();
const doctor = data.doctors.find((d) => d.id === "doc-ananya");
doctor.profile_id = "phase4-preview-doctor";
doctor.schedules = Array.from({ length: 7 }, (_, day_of_week) => ({ day_of_week, start_time: "00:00", end_time: "23:59", slot_duration_minutes: 15 }));
const today = hospitalNow().slice(0, 10);
const template = data.appointments[0];
for (const [i, slot] of ["23:15", "23:30"].entries()) {
  data.appointments.push({ ...template, id: `phase4-preview-appointment-${i}`, reference: `PHASE4-PREVIEW-${i}`, patient_id: "pat-1", doctor_id: doctor.id,
    doctor_name: doctor.full_name, department_id: doctor.department_id, appointment_date: today, slot_time: slot, status: "confirmed", payment_method: "pay_at_hospital", payment_status: "pay_at_hospital", status_history: [] });
  (data.reception_visits ??= []).push({ id: `phase4-preview-visit-${i}`, patient_id: "pat-1", doctor_id: doctor.id, appointment_id: `phase4-preview-appointment-${i}`, status: "registered", arrived_at: null, created_at: new Date().toISOString() });
}
function cookie(user) {
  const payload = Buffer.from(JSON.stringify({ ...user, mode: "demo" })).toString("base64url");
  return `nivara_demo_session=${payload}.${createHmac("sha256", env.DEMO_SESSION_SECRET).update(payload).digest("base64url")}`;
}
await mkdir(env.NIVARA_DEMO_DATA_DIR, { recursive: true });
await writeFile(path.join(env.NIVARA_DEMO_DATA_DIR, "nivara-demo.json"), JSON.stringify(data));
await writeFile(path.join(env.NIVARA_DEMO_DATA_DIR, "browser-fixture.json"), JSON.stringify({
  doctor: cookie({ id: doctor.profile_id, full_name: "Synthetic Queue Doctor", email: "doctor@example.test", role: "doctor" }),
  reception: cookie({ id: "phase4-preview-reception", full_name: "Synthetic Reception", email: "reception@example.test", role: "receptionist" }),
}));
console.log(`Disposable Phase 4 browser rehearsal at http://127.0.0.1:3104. Fixture folder ${env.NIVARA_DEMO_DATA_DIR}`);
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3104"], { env, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill());
child.on("exit", (code) => { process.exitCode = code ?? 1; });

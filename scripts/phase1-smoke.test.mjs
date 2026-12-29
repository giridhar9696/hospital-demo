import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createPhase1Environment } from "./phase1-environment.mjs";

test("isolated baseline registration, booking, patient isolation and logout", { timeout: 60000 }, async (t) => {
  const env = createPhase1Environment();
  const originalFile = path.join(process.cwd(), "data", "nivara-demo.json");
  const original = await readFile(originalFile).catch((error) => { if (error.code === "ENOENT") return null; throw error; });
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3101"], { env, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => { output = (output + chunk).slice(-4000); });
  let spawnError;
  child.on("error", (error) => { spawnError = error; });
  t.after(async () => {
    if (child.exitCode === null && !spawnError) { const exited = once(child, "exit"); child.kill(); await exited; }
    const unchanged = await readFile(originalFile).catch((error) => { if (error.code === "ENOENT") return null; throw error; });
    assert.deepEqual(unchanged, original, "default demo records must be unchanged");
  });

  // Wait for this child's startup message before connecting so an occupied port cannot receive test writes.
  for (let attempt = 0; !output.includes("Ready in"); attempt++) {
    if (spawnError) throw spawnError;
    assert.equal(child.exitCode, null, output);
    assert.ok(attempt < 150, `Local server did not become ready: ${output}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const base = "http://127.0.0.1:3101";
  const request = (route, body, cookie = "") => fetch(base + route, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const cookieOf = (response) => response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
  for (const route of ["/", "/login", "/register", "/book-appointment"]) assert.equal((await request(route)).status, 200, route);
  assert.equal((await request("/api/appointments")).status, 401);
  assert.equal((await request("/api/appointments", {})).status, 400);
  const email = `phase1-${Date.now()}@example.test`;
  const registration = await request("/api/auth/register", { full_name: "Phase One Test Patient", email, phone: "9999999999", password: "local-test-only-password" });
  assert.equal(registration.status, 201);
  const patientCookie = cookieOf(registration);
  assert.ok(patientCookie.includes("nivara_demo_session="));
  const dashboard = await request("/patient/dashboard", undefined, patientCookie);
  assert.equal(dashboard.status, 200);
  assert.equal(new URL(dashboard.url).pathname, "/patient/dashboard");
  assert.equal((await request("/api/admin/doctors", undefined, patientCookie)).status, 403);

  const date = new Date(); date.setDate(date.getDate() + 14); if (date.getDay() === 0) date.setDate(date.getDate() + 1);
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const slots = await (await request(`/api/slots?doctorId=doc-ananya&date=${day}`)).json();
  const slot = slots.slots.find((item) => item.available);
  assert.ok(slot, "seed doctor has an available future slot");
  const booking = { department_id: "dept-cardiology", doctor_id: "doc-ananya", appointment_date: day, slot_time: slot.time, patient_name: "Phase One Test Patient", patient_email: email, patient_phone: "9999999999", payment_method: "pay_at_hospital" };
  const booked = await request("/api/appointments", booking, patientCookie);
  assert.equal(booked.status, 201);
  const { appointment } = await booked.json();
  assert.equal(appointment.payment_status, "pay_at_hospital");
  assert.equal((await request("/api/appointments", booking, patientCookie)).status, 409);
  const own = await (await request("/api/appointments", undefined, patientCookie)).json();
  assert.ok(own.appointments.some((item) => item.id === appointment.id));
  const second = await request("/api/auth/register", { full_name: "Other Test Patient", email: `other-${email}`, phone: "9999999998", password: "local-test-only-password" });
  assert.equal(second.status, 201);
  const other = await (await request("/api/appointments", undefined, cookieOf(second))).json();
  assert.ok(!other.appointments.some((item) => item.id === appointment.id));
  const demoLogin = await request("/api/auth/login", { demoRole: "admin" });
  assert.equal(demoLogin.status, 200);
  const adminDashboard = await request("/admin/dashboard", undefined, cookieOf(demoLogin));
  assert.equal(adminDashboard.status, 200);
  assert.equal(new URL(adminDashboard.url).pathname, "/admin/dashboard");
  const staffCookie = cookieOf(demoLogin);
  assert.equal((await request("/reception", undefined, staffCookie)).status, 200);
  assert.equal((await request("/api/reception/day?date=" + day)).status, 401);
  assert.equal((await request("/api/reception/patients?q=Phase", undefined, patientCookie)).status, 403);
  assert.equal((await request("/api/reception/visits", null, staffCookie)).status, 400);
  const registrationBody = { request_id: randomUUID(), full_name: "Reception Test Patient", phone: "9999999997", email: "", date_of_birth: "", gender: "Prefer not to say", address: "", emergency_contact_name: "", emergency_contact_phone: "" };
  const receptionRegistered = await request("/api/reception/patients", registrationBody, staffCookie);
  assert.equal(receptionRegistered.status, 201);
  const { patient: receptionPatient } = await receptionRegistered.json();
  assert.ok(receptionPatient.patient_code);
  assert.equal(receptionPatient.profile_linked, false);
  const registeredAgain = await (await request("/api/reception/patients", registrationBody, staffCookie)).json();
  assert.equal(registeredAgain.patient.id, receptionPatient.id);
  const differentPerson = await (await request("/api/reception/patients", { ...registrationBody, request_id: randomUUID() }, staffCookie)).json();
  assert.notEqual(differentPerson.patient.id, receptionPatient.id, "shared name and phone never auto-merge");
  const matches = await (await request("/api/reception/patients?q=Reception%20Test", undefined, staffCookie)).json();
  assert.equal(matches.patients.length, 2);
  const openBody = { kind: "online", appointment_id: appointment.id, patient_id: appointment.patient_id, identity_confirmed: false, link_reason: "" };
  assert.equal((await request("/api/reception/visits", openBody, staffCookie)).status, 400);
  openBody.identity_confirmed = true;
  const opened = await request("/api/reception/visits", openBody, staffCookie);
  assert.equal(opened.status, 201);
  const { visit: onlineVisit } = await opened.json();
  assert.equal(onlineVisit.patient_id, appointment.patient_id);
  assert.equal(onlineVisit.arrived_at, null);
  assert.equal((await (await request("/api/reception/visits", openBody, staffCookie)).json()).visit.id, onlineVisit.id);
  assert.equal((await request("/api/reception/visits", { ...openBody, patient_id: receptionPatient.id, link_reason: "Identity confirmed" }, staffCookie)).status, 400);
  const freeSlots = (await (await request(`/api/slots?doctorId=doc-ananya&date=${day}`)).json()).slots.filter((s) => s.available);
  const walkIn = { kind: "walk_in", request_id: randomUUID(), patient_id: receptionPatient.id, doctor_id: "doc-ananya", date: day, slot_time: freeSlots[0].time, identity_confirmed: true };
  const walkInResult = await request("/api/reception/visits", walkIn, staffCookie);
  assert.equal(walkInResult.status, 201);
  const { visit: walkInVisit } = await walkInResult.json();
  assert.equal(walkInVisit.patient_id, receptionPatient.id);
  assert.equal(walkInVisit.status, "registered");
  assert.equal(walkInVisit.arrived_at, null);
  assert.equal((await (await request("/api/reception/visits", walkIn, staffCookie)).json()).visit.id, walkInVisit.id);
  assert.equal((await request("/api/appointments", { ...booking, slot_time: walkIn.slot_time }, patientCookie)).status, 409);
  const race = await Promise.all([
    request("/api/reception/visits", { ...walkIn, request_id: randomUUID(), slot_time: freeSlots[1].time }, staffCookie),
    request("/api/appointments", { ...booking, slot_time: freeSlots[1].time }, patientCookie),
  ]);
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409], "website and reception compete for one slot");
  const guestResult = await request("/api/appointments", { ...booking, patient_name: "Guest Test Patient", slot_time: freeSlots[2].time });
  assert.equal(guestResult.status, 201);
  const { appointment: guestBooking } = await guestResult.json();
  assert.notEqual(guestBooking.patient_id, appointment.patient_id, "guest email never links automatically");
  const matchedGuest = await request("/api/reception/visits", { ...openBody, appointment_id: guestBooking.id, patient_id: receptionPatient.id, link_reason: "Staff verified identity and existing record" }, staffCookie);
  assert.equal(matchedGuest.status, 201);
  const receptionDay = await (await request("/api/reception/day?date=" + day, undefined, staffCookie)).json();
  assert.equal(receptionDay.day.appointments.find((a) => a.id === walkInVisit.appointment_id).booking_source, "walk_in");
  assert.equal(receptionDay.day.appointments.find((a) => a.id === guestBooking.id).patient_id, receptionPatient.id);
  assert.equal((await request("/reception/queue", undefined, staffCookie)).status, 200);
  assert.equal((await request("/api/queue?date=" + day)).status, 401);
  assert.equal((await request("/api/queue?date=" + day, undefined, patientCookie)).status, 403);
  const queued = await (await request("/api/queue?date=" + day, undefined, staffCookie)).json();
  assert.ok(queued.queue.visits.some((v) => v.id === onlineVisit.id && !v.arrived_at));
  const queueAction = { visit_id: onlineVisit.id, version: 0, action: "skip", reason: "Patient temporarily absent", confirmed: false };
  assert.equal((await request("/api/queue", { ...queueAction, action: "start" }, staffCookie)).status, 403);
  assert.equal((await request("/api/queue", { ...queueAction, reason: "" }, staffCookie)).status, 400);
  assert.equal((await request("/api/queue", { ...queueAction, action: "arrive", confirmed: true }, staffCookie)).status, 400, "future consultation does not imply arrival");
  assert.equal((await request("/api/queue", queueAction, staffCookie)).status, 200);
  assert.equal((await request("/api/queue", queueAction, staffCookie)).status, 409);
  assert.equal((await request("/api/queue", { ...queueAction, version: 1, action: "resume" }, staffCookie)).status, 200);
  assert.equal((await request("/api/queue", { ...queueAction, version: 2, action: "cancel", reason: "Patient requested cancellation" }, staffCookie)).status, 200);
  const afterQueue = await (await request("/api/queue?date=" + day, undefined, staffCookie)).json();
  assert.equal(afterQueue.queue.visits.find((v) => v.id === onlineVisit.id).status, "cancelled");
  const released = await (await request(`/api/slots?doctorId=doc-ananya&date=${day}`)).json();
  assert.equal(released.slots.find((s) => s.time === appointment.slot_time).available, true);
  const logout = await request("/api/auth/logout", {}, patientCookie);
  assert.equal(logout.status, 200);
  assert.ok(logout.headers.getSetCookie().some((cookie) => cookie.startsWith("nivara_demo_session=") && /expires=Thu, 01 Jan 1970/i.test(cookie)));
  assert.equal((await request("/api/appointments")).status, 401);
  const saved = JSON.parse(await readFile(path.join(env.NIVARA_DEMO_DATA_DIR, "nivara-demo.json"), "utf8"));
  assert.ok(saved.appointments.some((item) => item.id === appointment.id));
  assert.ok(saved.audit_logs.some((a) => a.action === "LINK_BOOKING" && a.entity_ref === guestBooking.id));
  assert.equal(saved.payments.find((p) => p.reference_id === guestBooking.id).status, "pay_at_hospital");
});

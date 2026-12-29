import assert from "node:assert/strict";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
assert.equal(url, "https://zsnzismqrjfsfizsrtue.supabase.co", "Only the separate hospital test project is allowed");
assert.ok(key, "The test project's publishable key is required");
const request = (route, body) => fetch(`${url}/rest/v1/${route}`, {
  method: body === undefined ? "GET" : "POST",
  headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
  signal: AbortSignal.timeout(15000),
});
const catalogue = await request("departments?select=slug");
assert.equal(catalogue.status, 200);
assert.equal((await catalogue.json()).length, 12);
for (const table of ["profiles", "patients", "appointments", "clinical_notes", "payments", "audit_logs"]) {
  const response = await request(`${table}?select=id`);
  assert.ok([401, 403].includes(response.status), `Anonymous access must be denied for ${table}`);
}
const slots = await request("rpc/available_slots", { p_doctor_id: "10000000-0000-4000-8000-000000000099", p_date: "2099-01-01" });
assert.equal(slots.status, 200);
assert.deepEqual(await slots.json(), []);
const notes = await request("rpc/read_visit_notes", { p_visit_id: "10000000-0000-4000-8000-000000000099" });
assert.ok([401, 403].includes(notes.status));
console.log("PASS: public catalogue and availability work; anonymous identity, clinical, payment and audit reads are denied.");
console.log("This does not replace genuine staff-login checks, which remain pending credentials.");

import assert from "node:assert/strict";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
assert.equal(url, "https://zsnzismqrjfsfizsrtue.supabase.co", "This check is restricted to the separate hospital test project");
assert.ok(key, "The test project's publishable key is required");
const response = await fetch(`${url}/rest/v1/departments?select=slug`, {
  headers: { apikey: key, Authorization: `Bearer ${key}` },
  signal: AbortSignal.timeout(15000),
});
assert.equal(response.status, 200, "Test database public catalogue should be readable");
const departments = await response.json();
assert.equal(departments.length, 12, "Expected the existing fictional department seed");
console.log("PASS: separate Supabase test project exposes the 12 seeded departments through its public catalogue policy.");
console.log("This read-only check does not validate staff authentication or operational database writes.");

import assert from "node:assert/strict";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
assert.equal(url,"https://zsnzismqrjfsfizsrtue.supabase.co","Only the hospital test project is allowed");
assert.ok(key);
const headers = {apikey:key,Authorization:`Bearer ${key}`,"Content-Type":"application/json"};
const departments = await fetch(`${url}/rest/v1/departments?select=id&slug=eq.cardiology`,{headers,signal:AbortSignal.timeout(15000)});
assert.equal(departments.status,200);
const [department]=await departments.json();
assert.ok(department);
// Run only after creating the named concurrency fixture. Cleanup is performed through the database test connection.
const responses=await Promise.all(["a","b"].map((patient) => fetch(`${url}/rest/v1/rpc/book_appointment_atomic`,{
  method:"POST",headers,signal:AbortSignal.timeout(15000),
  body:JSON.stringify({p_reference:"",p_patient_id:null,p_patient_name:`Phase2 Race ${patient}`,
    p_patient_email:`phase2-race-${patient}@example.test`,p_patient_phone:"9999999999",
    p_doctor_id:"10000000-0000-4000-8000-000000000091",p_department_id:department.id,
    p_appointment_date:"2099-01-01",p_slot_time:"09:30",p_reason:"Synthetic concurrency fixture",p_payment_method:"pay_at_hospital"}),
})));
const statuses=responses.map((r) => r.status);
assert.equal(statuses.filter((s) => s===200).length,1,`Exactly one booking must succeed: ${statuses}`);
assert.equal(statuses.filter((s) => s===400||s===409).length,1,`The conflicting booking must fail: ${statuses}`);
console.log(`PASS: concurrent public booking requests returned ${statuses.join(" and ")}; one slot winner.`);
